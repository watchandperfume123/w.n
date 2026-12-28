-- ============================================================================
-- W.N. FASHION - Migration 002: Row Level Security (RLS) & Storage Policies
-- Zero open writes; strict least-privilege access on every table.
-- ============================================================================

-- Helper: check if current authenticated user is an active admin
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
      and is_active = true
  );
$$;

-- Helper: check if current authenticated user has specific admin roles
create or replace function public.has_admin_role(allowed_roles public.admin_role_enum[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = auth.uid()
      and is_active = true
      and role = any(allowed_roles)
  );
$$;

-- Enable RLS on ALL tables
do $$
declare t text;
begin
  foreach t in array array[
    'users','customer_profiles','admin_users','categories','products',
    'product_images','product_variants','inventory','inventory_movements',
    'addresses','carts','cart_items','coupons','orders','order_items',
    'order_status_history','payments','reviews','wishlists','store_settings',
    'contact_messages'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- users
-- ----------------------------------------------------------------------------
create policy "users_select_self_or_admin" on public.users
  for select using (id = auth.uid() or public.is_admin());

create policy "users_update_self_or_admin" on public.users
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- ----------------------------------------------------------------------------
-- customer_profiles
-- ----------------------------------------------------------------------------
create policy "profiles_select_self_or_admin" on public.customer_profiles
  for select using (user_id = auth.uid() or public.is_admin());

create policy "profiles_insert_self" on public.customer_profiles
  for insert with check (user_id = auth.uid() or public.is_admin());

create policy "profiles_update_self_or_admin" on public.customer_profiles
  for update using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- ----------------------------------------------------------------------------
-- admin_users (ONLY super_admin or self read; NO client self-promotion!)
-- ----------------------------------------------------------------------------
create policy "admin_users_select_self_or_super" on public.admin_users
  for select using (
    user_id = auth.uid()
    or public.has_admin_role(array['super_admin']::public.admin_role_enum[])
  );

create policy "admin_users_manage_super_only" on public.admin_users
  for all using (public.has_admin_role(array['super_admin']::public.admin_role_enum[]))
  with check (public.has_admin_role(array['super_admin']::public.admin_role_enum[]));

-- ----------------------------------------------------------------------------
-- categories (public read active, admin write)
-- ----------------------------------------------------------------------------
create policy "categories_public_read" on public.categories
  for select using (is_active = true or public.is_admin());

create policy "categories_admin_write" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- products (public read active, admin write)
-- ----------------------------------------------------------------------------
create policy "products_public_read" on public.products
  for select using (is_active = true or public.is_admin());

create policy "products_admin_write" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- product_images
-- ----------------------------------------------------------------------------
create policy "product_images_public_read" on public.product_images
  for select using (
    exists (
      select 1 from public.products p
      where p.id = product_images.product_id
        and (p.is_active = true or public.is_admin())
    )
  );

create policy "product_images_admin_write" on public.product_images
  for all using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- product_variants
-- ----------------------------------------------------------------------------
create policy "variants_public_read" on public.product_variants
  for select using (
    is_active = true
    and exists (
      select 1 from public.products p
      where p.id = product_variants.product_id and p.is_active = true
    )
    or public.is_admin()
  );

create policy "variants_admin_write" on public.product_variants
  for all using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- inventory (public can read stock availability for active variants; admin writes via RPC/API)
-- ----------------------------------------------------------------------------
create policy "inventory_public_read" on public.inventory
  for select using (true);

create policy "inventory_admin_write" on public.inventory
  for all using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- inventory_movements (admin only)
-- ----------------------------------------------------------------------------
create policy "inv_movements_admin_select" on public.inventory_movements
  for select using (public.is_admin());

create policy "inv_movements_admin_insert" on public.inventory_movements
  for insert with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- addresses (owner or admin)
-- ----------------------------------------------------------------------------
create policy "addresses_owner_all" on public.addresses
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- ----------------------------------------------------------------------------
-- carts & cart_items (owner or admin)
-- ----------------------------------------------------------------------------
create policy "carts_owner_all" on public.carts
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

create policy "cart_items_owner_all" on public.cart_items
  for all using (
    exists (
      select 1 from public.carts c
      where c.id = cart_items.cart_id
        and (c.user_id = auth.uid() or public.is_admin())
    )
  )
  with check (
    exists (
      select 1 from public.carts c
      where c.id = cart_items.cart_id
        and (c.user_id = auth.uid() or public.is_admin())
    )
  );

-- ----------------------------------------------------------------------------
-- coupons (ONLY admin reads full table directly; customers validate via server API)
-- ----------------------------------------------------------------------------
create policy "coupons_admin_all" on public.coupons
  for all using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- orders (owner read; inserts/updates happen strictly server-side via service role / RPC)
-- ----------------------------------------------------------------------------
create policy "orders_select_owner_or_admin" on public.orders
  for select using (user_id = auth.uid() or public.is_admin());

create policy "orders_admin_update" on public.orders
  for update using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- order_items
-- ----------------------------------------------------------------------------
create policy "order_items_select_owner_or_admin" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_items.order_id
        and (o.user_id = auth.uid() or public.is_admin())
    )
  );

-- ----------------------------------------------------------------------------
-- order_status_history
-- ----------------------------------------------------------------------------
create policy "order_history_select_owner_or_admin" on public.order_status_history
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_status_history.order_id
        and (o.user_id = auth.uid() or public.is_admin())
    )
  );

-- ----------------------------------------------------------------------------
-- payments
-- ----------------------------------------------------------------------------
create policy "payments_select_owner_or_admin" on public.payments
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = payments.order_id
        and (o.user_id = auth.uid() or public.is_admin())
    )
  );

create policy "payments_admin_update" on public.payments
  for update using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- reviews
-- ----------------------------------------------------------------------------
create policy "reviews_public_read_approved" on public.reviews
  for select using (is_approved = true or user_id = auth.uid() or public.is_admin());

create policy "reviews_owner_insert" on public.reviews
  for insert with check (user_id = auth.uid());

create policy "reviews_owner_update_or_admin" on public.reviews
  for update using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

create policy "reviews_owner_delete_or_admin" on public.reviews
  for delete using (user_id = auth.uid() or public.is_admin());

-- ----------------------------------------------------------------------------
-- wishlists
-- ----------------------------------------------------------------------------
create policy "wishlists_owner_all" on public.wishlists
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- ----------------------------------------------------------------------------
-- store_settings (public read, admin write)
-- ----------------------------------------------------------------------------
create policy "store_settings_public_read" on public.store_settings
  for select using (true);

create policy "store_settings_admin_update" on public.store_settings
  for update using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- contact_messages (anyone inserts via server API; admin reads/updates)
-- ----------------------------------------------------------------------------
create policy "contact_messages_admin_all" on public.contact_messages
  for all using (public.is_admin()) with check (public.is_admin());

-- ----------------------------------------------------------------------------
-- Storage bucket for product images (public read, admin upload/delete)
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
on conflict (id) do nothing;

drop policy if exists "product_images_bucket_public_read" on storage.objects;
create policy "product_images_bucket_public_read" on storage.objects
  for select using (bucket_id = 'product-images');

drop policy if exists "product_images_bucket_admin_insert" on storage.objects;
create policy "product_images_bucket_admin_insert" on storage.objects
  for insert with check (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product_images_bucket_admin_update" on storage.objects;
create policy "product_images_bucket_admin_update" on storage.objects
  for update using (bucket_id = 'product-images' and public.is_admin());

drop policy if exists "product_images_bucket_admin_delete" on storage.objects;
create policy "product_images_bucket_admin_delete" on storage.objects
  for delete using (bucket_id = 'product-images' and public.is_admin());
