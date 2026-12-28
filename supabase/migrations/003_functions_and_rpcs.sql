-- ============================================================================
-- W.N. FASHION - Migration 003: Atomic Order, Stock & Reporting Functions
-- Executed strictly server-side using the service role key (SECURITY DEFINER).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Generate unique order number: WNF-YYYYMMDD-001001
-- ----------------------------------------------------------------------------
create or replace function public.generate_order_number()
returns text
language plpgsql
as $$
declare
  v_seq bigint;
begin
  v_seq := nextval('public.order_number_seq');
  return 'WNF-' || to_char(now() at time zone 'Asia/Karachi', 'YYYYMMDD') || '-' || lpad(v_seq::text, 6, '0');
end;
$$;

-- ----------------------------------------------------------------------------
-- Atomic Order Creation with Row Locks, Idempotency & Authoritative Pricing
-- ----------------------------------------------------------------------------
create or replace function public.create_order_atomic(
  p_user_id uuid,
  p_idempotency_key text,
  p_payment_method public.payment_method_enum,
  p_customer_name text,
  p_customer_email text,
  p_customer_phone text,
  p_shipping_address jsonb,
  p_customer_notes text,
  p_coupon_code text,
  p_items jsonb -- [{ "variant_id": "uuid", "quantity": 1 }]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.orders%rowtype;
  v_settings public.store_settings%rowtype;
  v_order_id uuid;
  v_order_number text;
  v_item jsonb;
  v_variant_id uuid;
  v_qty integer;
  v_rec record;
  v_unit_price numeric(12, 2);
  v_line_total numeric(12, 2);
  v_subtotal numeric(12, 2) := 0;
  v_eligible_subtotal numeric(12, 2) := 0;
  v_clothing_subtotal numeric(12, 2) := 0;
  v_shoes_subtotal numeric(12, 2) := 0;
  v_discount numeric(12, 2) := 0;
  v_shipping numeric(12, 2) := 0;
  v_tax numeric(12, 2) := 0;
  v_total numeric(12, 2) := 0;
  v_coupon public.coupons%rowtype;
  v_coupon_id uuid := null;
  v_coupon_applied_code text := null;
  v_payment_status public.payment_status_enum;
  v_order_items_buffer jsonb := '[]'::jsonb;
  v_primary_img text;
begin
  -- 1. Idempotency check (prevents duplicate submissions)
  if p_idempotency_key is null or length(trim(p_idempotency_key)) < 8 then
    raise exception 'INVALID_IDEMPOTENCY_KEY: Valid idempotency key is required.';
  end if;

  select * into v_existing from public.orders where idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object(
      'duplicate', true,
      'order_id', v_existing.id,
      'order_number', v_existing.order_number,
      'status', v_existing.status,
      'payment_method', v_existing.payment_method,
      'payment_status', v_existing.payment_status,
      'total_amount', v_existing.total_amount
    );
  end if;

  -- 2. Validate items payload
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART: At least one item is required to place an order.';
  end if;

  -- 3. Load store settings
  select * into v_settings from public.store_settings where id = 1;
  if p_payment_method = 'cod' and not coalesce(v_settings.cod_enabled, true) then
    raise exception 'PAYMENT_DISABLED: Cash on Delivery is currently disabled.';
  end if;
  if p_payment_method <> 'cod' and not coalesce(v_settings.online_payment_enabled, false) then
    raise exception 'PAYMENT_DISABLED: Online payment gateway is not currently enabled.';
  end if;

  -- 4. Lock & validate every variant + inventory row in deterministic order (prevents deadlocks)
  for v_item in
    select value
    from jsonb_array_elements(p_items)
    order by (value->>'variant_id')
  loop
    v_variant_id := (v_item->>'variant_id')::uuid;
    v_qty := (v_item->>'quantity')::integer;

    if v_qty is null or v_qty <= 0 or v_qty > 50 then
      raise exception 'INVALID_QUANTITY: Item quantity must be between 1 and 50.';
    end if;

    select
      pv.id as variant_id,
      pv.sku,
      pv.size,
      pv.color,
      pv.price_override,
      pv.is_active as variant_active,
      p.id as product_id,
      p.name as product_name,
      p.product_type,
      p.department,
      p.base_price,
      p.discount_percent,
      p.is_active as product_active,
      i.id as inventory_id,
      i.stock_quantity,
      i.reserved_quantity
    into v_rec
    from public.product_variants pv
    join public.products p on p.id = pv.product_id
    join public.inventory i on i.variant_id = pv.id
    where pv.id = v_variant_id
    for update of i;

    if not found then
      raise exception 'VARIANT_NOT_FOUND: Selected product variant does not exist.';
    end if;

    if not v_rec.variant_active or not v_rec.product_active then
      raise exception 'PRODUCT_UNAVAILABLE: % (% / %) is no longer available.', v_rec.product_name, v_rec.size, v_rec.color;
    end if;

    if (v_rec.stock_quantity - v_rec.reserved_quantity) < v_qty then
      raise exception 'INSUFFICIENT_STOCK: Only % left in stock for % (% / %).',
        greatest(v_rec.stock_quantity - v_rec.reserved_quantity, 0),
        v_rec.product_name, v_rec.size, v_rec.color;
    end if;

    -- Authoritative server-side unit price calculation
    v_unit_price := coalesce(v_rec.price_override, v_rec.base_price);
    if v_rec.discount_percent > 0 then
      v_unit_price := round(v_unit_price * (1 - (v_rec.discount_percent / 100.0)), 2);
    end if;
    v_line_total := round(v_unit_price * v_qty, 2);

    v_subtotal := v_subtotal + v_line_total;
    if v_rec.product_type = 'clothing' then
      v_clothing_subtotal := v_clothing_subtotal + v_line_total;
    else
      v_shoes_subtotal := v_shoes_subtotal + v_line_total;
    end if;

    select url into v_primary_img
    from public.product_images
    where product_id = v_rec.product_id
    order by is_primary desc, sort_order asc
    limit 1;

    -- Reserve stock immediately (deducted permanently when Confirmed)
    update public.inventory
    set reserved_quantity = reserved_quantity + v_qty
    where variant_id = v_variant_id;

    v_order_items_buffer := v_order_items_buffer || jsonb_build_object(
      'product_id', v_rec.product_id,
      'variant_id', v_rec.variant_id,
      'product_name', v_rec.product_name,
      'product_type', v_rec.product_type,
      'department', v_rec.department,
      'sku', v_rec.sku,
      'size', v_rec.size,
      'color', v_rec.color,
      'image_url', v_primary_img,
      'unit_price', v_unit_price,
      'quantity', v_qty,
      'line_total', v_line_total
    );
  end loop;

  -- 5. Server-side coupon validation (with row lock on usage_limit)
  if p_coupon_code is not null and length(trim(p_coupon_code)) > 0 then
    select * into v_coupon
    from public.coupons
    where code = trim(p_coupon_code)
      and is_active = true
    for update;

    if not found then
      raise exception 'INVALID_COUPON: Coupon code is invalid or inactive.';
    end if;
    if v_coupon.starts_at is not null and now() < v_coupon.starts_at then
      raise exception 'INVALID_COUPON: This coupon is not active yet.';
    end if;
    if v_coupon.expires_at is not null and now() > v_coupon.expires_at then
      raise exception 'INVALID_COUPON: This coupon has expired.';
    end if;
    if v_coupon.usage_limit is not null and v_coupon.used_count >= v_coupon.usage_limit then
      raise exception 'INVALID_COUPON: This coupon usage limit has been reached.';
    end if;

    v_eligible_subtotal := case
      when v_coupon.applies_to_type = 'clothing' then v_clothing_subtotal
      when v_coupon.applies_to_type = 'shoes' then v_shoes_subtotal
      else v_subtotal
    end;

    if v_eligible_subtotal <= 0 then
      raise exception 'INVALID_COUPON: Coupon does not apply to the items in your cart.';
    end if;
    if v_subtotal < v_coupon.min_order_amount then
      raise exception 'INVALID_COUPON: Minimum order amount of % is required for this coupon.', v_coupon.min_order_amount;
    end if;

    if v_coupon.discount_type = 'percentage' then
      v_discount := round(v_eligible_subtotal * (v_coupon.discount_value / 100.0), 2);
    else
      v_discount := least(v_coupon.discount_value, v_eligible_subtotal);
    end if;

    if v_coupon.max_discount_amount is not null then
      v_discount := least(v_discount, v_coupon.max_discount_amount);
    end if;

    v_discount := least(v_discount, v_subtotal);
    v_coupon_id := v_coupon.id;
    v_coupon_applied_code := v_coupon.code::text;

    update public.coupons set used_count = used_count + 1 where id = v_coupon.id;
  end if;

  -- 6. Shipping & tax
  if coalesce(v_settings.free_shipping_threshold, 0) > 0
     and (v_subtotal - v_discount) >= v_settings.free_shipping_threshold then
    v_shipping := 0;
  else
    v_shipping := coalesce(v_settings.default_shipping_fee, 0);
  end if;

  v_tax := round((v_subtotal - v_discount) * (coalesce(v_settings.tax_percent, 0) / 100.0), 2);
  v_total := round(greatest((v_subtotal - v_discount) + v_shipping + v_tax, 0), 2);

  v_order_number := public.generate_order_number();
  v_payment_status := case when p_payment_method = 'cod' then 'pending' else 'awaiting_verification' end;

  -- 7. Insert order
  insert into public.orders (
    order_number, user_id, idempotency_key, status, payment_method, payment_status,
    subtotal, discount_amount, shipping_fee, tax_amount, total_amount,
    coupon_id, coupon_code, customer_name, customer_email, customer_phone,
    shipping_address_snapshot, customer_notes
  )
  values (
    v_order_number, p_user_id, p_idempotency_key, 'New', p_payment_method, v_payment_status,
    v_subtotal, v_discount, v_shipping, v_tax, v_total,
    v_coupon_id, v_coupon_applied_code, trim(p_customer_name), trim(p_customer_email), trim(p_customer_phone),
    p_shipping_address, p_customer_notes
  )
  returning id into v_order_id;

  -- 8. Insert order items
  for v_item in select value from jsonb_array_elements(v_order_items_buffer)
  loop
    insert into public.order_items (
      order_id, product_id, variant_id, product_name, product_type, department,
      sku, size, color, image_url, unit_price, quantity, line_total
    )
    values (
      v_order_id,
      (v_item->>'product_id')::uuid,
      (v_item->>'variant_id')::uuid,
      v_item->>'product_name',
      (v_item->>'product_type')::public.product_type_enum,
      (v_item->>'department')::public.department_type,
      v_item->>'sku',
      v_item->>'size',
      v_item->>'color',
      v_item->>'image_url',
      (v_item->>'unit_price')::numeric,
      (v_item->>'quantity')::integer,
      (v_item->>'line_total')::numeric
    );
  end loop;

  -- 9. Initial status history
  insert into public.order_status_history (order_id, from_status, to_status, note, changed_by)
  values (v_order_id, null, 'New', 'Order placed by customer', p_user_id);

  -- 10. Initial payment record
  insert into public.payments (order_id, provider, amount, currency, status)
  values (v_order_id, p_payment_method, v_total, coalesce(v_settings.currency_code, 'PKR'), v_payment_status);

  -- 11. Clear authenticated customer's DB cart
  if p_user_id is not null then
    delete from public.cart_items
    where cart_id in (select id from public.carts where user_id = p_user_id);
  end if;

  return jsonb_build_object(
    'duplicate', false,
    'order_id', v_order_id,
    'order_number', v_order_number,
    'status', 'New',
    'payment_method', p_payment_method,
    'payment_status', v_payment_status,
    'subtotal', v_subtotal,
    'discount_amount', v_discount,
    'shipping_fee', v_shipping,
    'tax_amount', v_tax,
    'total_amount', v_total
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- Atomic Order Status Transition + Inventory Deduction / Restoration
-- ----------------------------------------------------------------------------
create or replace function public.transition_order_status(
  p_order_id uuid,
  p_new_status public.order_status_enum,
  p_actor_user_id uuid,
  p_note text default null,
  p_courier_name text default null,
  p_tracking_number text default null,
  p_admin_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_item record;
  v_inv public.inventory%rowtype;
  v_deducted boolean;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'ORDER_NOT_FOUND: Order does not exist.';
  end if;

  v_deducted := v_order.inventory_deducted;

  -- If status didn't change, still allow updating notes/tracking
  if v_order.status = p_new_status then
    update public.orders
    set courier_name = coalesce(p_courier_name, courier_name),
        tracking_number = coalesce(p_tracking_number, tracking_number),
        admin_notes = coalesce(p_admin_notes, admin_notes)
    where id = p_order_id;
    return jsonb_build_object('order_id', v_order.id, 'order_number', v_order.order_number, 'status', v_order.status);
  end if;

  -- Validate allowed transitions
  if v_order.status in ('Cancelled', 'Returned') then
    raise exception 'INVALID_TRANSITION: Cannot change status of a % order.', v_order.status;
  end if;

  if v_order.status = 'Delivered' and p_new_status <> 'Returned' then
    raise exception 'INVALID_TRANSITION: Delivered orders can only move to Returned.';
  end if;

  -- Confirming / Moving past New: validate & permanently deduct stock (releasing reservation)
  if p_new_status in ('Confirmed', 'Processing', 'Shipped', 'Delivered') and not v_deducted then
    for v_item in
      select variant_id, quantity, product_name, size, color
      from public.order_items
      where order_id = p_order_id and variant_id is not null
      order by variant_id
    loop
      select * into v_inv from public.inventory where variant_id = v_item.variant_id for update;
      if not found or v_inv.stock_quantity < v_item.quantity then
        raise exception 'INSUFFICIENT_STOCK: Not enough physical stock for % (% / %).',
          v_item.product_name, v_item.size, v_item.color;
      end if;

      update public.inventory
      set stock_quantity = stock_quantity - v_item.quantity,
          reserved_quantity = greatest(reserved_quantity - v_item.quantity, 0)
      where variant_id = v_item.variant_id;

      insert into public.inventory_movements (
        variant_id, delta, balance_after, reason, reference_type, reference_id, actor_user_id
      )
      values (
        v_item.variant_id,
        -v_item.quantity,
        v_inv.stock_quantity - v_item.quantity,
        'Order ' || v_order.order_number || ' ' || p_new_status::text,
        'order',
        v_order.order_number,
        p_actor_user_id
      );
    end loop;
    v_deducted := true;
  end if;

  -- Cancelling or Returning: restore physical stock if deducted, else release reservation
  if p_new_status in ('Cancelled', 'Returned') then
    for v_item in
      select variant_id, quantity
      from public.order_items
      where order_id = p_order_id and variant_id is not null
      order by variant_id
    loop
      select * into v_inv from public.inventory where variant_id = v_item.variant_id for update;
      if found then
        if v_deducted then
          update public.inventory
          set stock_quantity = stock_quantity + v_item.quantity
          where variant_id = v_item.variant_id;

          insert into public.inventory_movements (
            variant_id, delta, balance_after, reason, reference_type, reference_id, actor_user_id
          )
          values (
            v_item.variant_id,
            v_item.quantity,
            v_inv.stock_quantity + v_item.quantity,
            'Order ' || v_order.order_number || ' ' || p_new_status::text,
            'order',
            v_order.order_number,
            p_actor_user_id
          );
        else
          update public.inventory
          set reserved_quantity = greatest(reserved_quantity - v_item.quantity, 0)
          where variant_id = v_item.variant_id;
        end if;
      end if;
    end loop;
    if v_deducted then
      v_deducted := false;
    end if;
  end if;

  -- Update order timestamps & metadata
  update public.orders
  set status = p_new_status,
      inventory_deducted = v_deducted,
      courier_name = coalesce(p_courier_name, courier_name),
      tracking_number = coalesce(p_tracking_number, tracking_number),
      admin_notes = coalesce(p_admin_notes, admin_notes),
      confirmed_at = case when p_new_status = 'Confirmed' and confirmed_at is null then now() else confirmed_at end,
      shipped_at = case when p_new_status = 'Shipped' and shipped_at is null then now() else shipped_at end,
      delivered_at = case when p_new_status = 'Delivered' and delivered_at is null then now() else delivered_at end,
      cancelled_at = case when p_new_status = 'Cancelled' and cancelled_at is null then now() else cancelled_at end,
      returned_at = case when p_new_status = 'Returned' and returned_at is null then now() else returned_at end,
      payment_status = case
        when p_new_status = 'Delivered' and payment_method = 'cod' then 'paid'::public.payment_status_enum
        when p_new_status = 'Returned' and payment_status = 'paid' then 'refunded'::public.payment_status_enum
        else payment_status
      end
  where id = p_order_id;

  -- Keep COD payment row in sync when Delivered
  if p_new_status = 'Delivered' and v_order.payment_method = 'cod' then
    update public.payments
    set status = 'paid', verified_at = now()
    where order_id = p_order_id and provider = 'cod';
  elsif p_new_status = 'Returned' then
    update public.payments
    set status = 'refunded'
    where order_id = p_order_id and status = 'paid';
  end if;

  insert into public.order_status_history (order_id, from_status, to_status, note, changed_by)
  values (p_order_id, v_order.status, p_new_status, p_note, p_actor_user_id);

  return jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'from_status', v_order.status,
    'status', p_new_status,
    'inventory_deducted', v_deducted
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- Atomic Inventory Adjustment with Audit Log
-- ----------------------------------------------------------------------------
create or replace function public.adjust_inventory(
  p_variant_id uuid,
  p_delta integer,
  p_reason text,
  p_actor_user_id uuid,
  p_reference_type text default 'manual',
  p_reference_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inv public.inventory%rowtype;
  v_new_qty integer;
begin
  select * into v_inv from public.inventory where variant_id = p_variant_id for update;
  if not found then
    raise exception 'INVENTORY_NOT_FOUND: Inventory record does not exist for this variant.';
  end if;

  v_new_qty := v_inv.stock_quantity + p_delta;
  if v_new_qty < 0 then
    raise exception 'NEGATIVE_STOCK: Adjustment would result in negative stock (%).', v_new_qty;
  end if;

  update public.inventory
  set stock_quantity = v_new_qty
  where variant_id = p_variant_id;

  insert into public.inventory_movements (
    variant_id, delta, balance_after, reason, reference_type, reference_id, actor_user_id
  )
  values (
    p_variant_id, p_delta, v_new_qty, coalesce(nullif(trim(p_reason), ''), 'Manual stock adjustment'),
    p_reference_type, p_reference_id, p_actor_user_id
  );

  return jsonb_build_object(
    'variant_id', p_variant_id,
    'previous_quantity', v_inv.stock_quantity,
    'stock_quantity', v_new_qty,
    'reserved_quantity', v_inv.reserved_quantity,
    'available_quantity', greatest(v_new_qty - v_inv.reserved_quantity, 0)
  );
end;
$$;

-- Revoke public execute on mutating security definer RPCs; only service_role calls them
revoke all on function public.create_order_atomic(uuid, text, public.payment_method_enum, text, text, text, jsonb, text, text, jsonb) from public, anon, authenticated;
revoke all on function public.transition_order_status(uuid, public.order_status_enum, uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.adjust_inventory(uuid, integer, text, uuid, text, text) from public, anon, authenticated;

grant execute on function public.create_order_atomic(uuid, text, public.payment_method_enum, text, text, text, jsonb, text, text, jsonb) to service_role;
grant execute on function public.transition_order_status(uuid, public.order_status_enum, uuid, text, text, text, text) to service_role;
grant execute on function public.adjust_inventory(uuid, integer, text, uuid, text, text) to service_role;
