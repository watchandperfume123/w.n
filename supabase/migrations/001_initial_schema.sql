-- ============================================================================
-- W.N. FASHION - Migration 001: Complete Core Schema
-- Run in Supabase SQL Editor or via Supabase CLI (`supabase db push`)
-- ============================================================================

-- Extensions
create extension if not exists "pgcrypto";
create extension if not exists "citext";

-- ----------------------------------------------------------------------------
-- Enums / Domain types
-- ----------------------------------------------------------------------------
do $$ begin
  create type public.department_type as enum ('men', 'women', 'kids');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.product_type_enum as enum ('clothing', 'shoes');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.admin_role_enum as enum ('super_admin', 'manager', 'inventory_clerk', 'support');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.order_status_enum as enum (
    'New',
    'Confirmed',
    'Processing',
    'Shipped',
    'Delivered',
    'Cancelled',
    'Returned'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_method_enum as enum ('cod', 'safepay', 'jazzcash', 'easypaisa');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.payment_status_enum as enum (
    'pending',
    'awaiting_verification',
    'paid',
    'failed',
    'refunded'
  );
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.discount_type_enum as enum ('percentage', 'fixed');
exception when duplicate_object then null; end $$;

-- ----------------------------------------------------------------------------
-- Updated_at helper trigger function
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. users (application mirror of auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email citext unique not null,
  full_name text not null default '',
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. customer_profiles
-- ----------------------------------------------------------------------------
create table if not exists public.customer_profiles (
  user_id uuid primary key references public.users(id) on delete cascade,
  full_name text not null default '',
  phone text,
  date_of_birth date,
  gender text check (gender is null or gender in ('male', 'female', 'other', 'prefer_not_to_say')),
  marketing_opt_in boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. admin_users (ONLY source of truth for admin authorization)
-- ----------------------------------------------------------------------------
create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique not null references auth.users(id) on delete cascade,
  email citext unique not null,
  full_name text not null default '',
  role public.admin_role_enum not null default 'manager',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 4. categories
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  department public.department_type not null,
  product_type public.product_type_enum not null,
  description text,
  image_url text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_categories_dept_type on public.categories (department, product_type, is_active);

-- ----------------------------------------------------------------------------
-- 5. products
-- ----------------------------------------------------------------------------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text unique not null,
  product_type public.product_type_enum not null,
  department public.department_type not null,
  category_id uuid references public.categories(id) on delete set null,
  brand text not null default 'W.N. FASHION',
  sku_prefix text not null,
  description text not null default '',
  material_care text,
  size_guide text,
  base_price numeric(12, 2) not null check (base_price >= 0),
  compare_at_price numeric(12, 2) check (compare_at_price is null or compare_at_price >= 0),
  discount_percent numeric(5, 2) not null default 0 check (discount_percent >= 0 and discount_percent <= 95),
  is_featured boolean not null default false,
  is_active boolean not null default true,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_products_type_dept_active on public.products (product_type, department, is_active);
create index if not exists idx_products_category on public.products (category_id);
create index if not exists idx_products_featured on public.products (is_featured, is_active);
create index if not exists idx_products_created_at on public.products (created_at desc);

-- ----------------------------------------------------------------------------
-- 5b. product_images
-- ----------------------------------------------------------------------------
create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  url text not null,
  alt_text text not null default '',
  color text,
  is_primary boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_product_images_product on public.product_images (product_id, sort_order);

-- ----------------------------------------------------------------------------
-- 6. product_variants (size + color + SKU per product)
-- ----------------------------------------------------------------------------
create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  sku text unique not null,
  size text not null,
  color text not null,
  color_hex text not null default '#111110',
  price_override numeric(12, 2) check (price_override is null or price_override >= 0),
  compare_at_price_override numeric(12, 2) check (compare_at_price_override is null or compare_at_price_override >= 0),
  weight_grams integer check (weight_grams is null or weight_grams >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, size, color)
);

create index if not exists idx_variants_product on public.product_variants (product_id, is_active);
create index if not exists idx_variants_size_color on public.product_variants (size, color);

-- ----------------------------------------------------------------------------
-- 7. inventory (1-to-1 with product_variants)
-- ----------------------------------------------------------------------------
create table if not exists public.inventory (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid unique not null references public.product_variants(id) on delete cascade,
  stock_quantity integer not null default 0 check (stock_quantity >= 0),
  reserved_quantity integer not null default 0 check (reserved_quantity >= 0),
  low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 7b. inventory_movements (immutable audit log)
-- ----------------------------------------------------------------------------
create table if not exists public.inventory_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  delta integer not null,
  balance_after integer not null check (balance_after >= 0),
  reason text not null,
  reference_type text,
  reference_id text,
  actor_user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_inv_movements_variant on public.inventory_movements (variant_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 8. addresses
-- ----------------------------------------------------------------------------
create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  label text not null default 'Home',
  recipient_name text not null,
  phone text not null,
  street_line1 text not null,
  street_line2 text,
  city text not null,
  province text not null default '',
  postal_code text,
  country text not null default 'Pakistan',
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_addresses_user on public.addresses (user_id);

-- ----------------------------------------------------------------------------
-- 9. carts
-- ----------------------------------------------------------------------------
create table if not exists public.carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.users(id) on delete cascade,
  session_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (user_id is not null or session_id is not null)
);

-- ----------------------------------------------------------------------------
-- 10. cart_items
-- ----------------------------------------------------------------------------
create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  cart_id uuid not null references public.carts(id) on delete cascade,
  variant_id uuid not null references public.product_variants(id) on delete cascade,
  quantity integer not null check (quantity > 0 and quantity <= 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (cart_id, variant_id)
);

-- ----------------------------------------------------------------------------
-- 11. coupons
-- ----------------------------------------------------------------------------
create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code citext unique not null,
  description text not null default '',
  discount_type public.discount_type_enum not null,
  discount_value numeric(12, 2) not null check (discount_value > 0),
  min_order_amount numeric(12, 2) not null default 0 check (min_order_amount >= 0),
  max_discount_amount numeric(12, 2) check (max_discount_amount is null or max_discount_amount >= 0),
  applies_to_type public.product_type_enum,
  usage_limit integer check (usage_limit is null or usage_limit > 0),
  used_count integer not null default 0 check (used_count >= 0),
  starts_at timestamptz,
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 12. orders
-- ----------------------------------------------------------------------------
create sequence if not exists public.order_number_seq start 1001;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text unique not null,
  user_id uuid references public.users(id) on delete set null,
  idempotency_key text unique not null,
  status public.order_status_enum not null default 'New',
  payment_method public.payment_method_enum not null default 'cod',
  payment_status public.payment_status_enum not null default 'pending',
  subtotal numeric(12, 2) not null check (subtotal >= 0),
  discount_amount numeric(12, 2) not null default 0 check (discount_amount >= 0),
  shipping_fee numeric(12, 2) not null default 0 check (shipping_fee >= 0),
  tax_amount numeric(12, 2) not null default 0 check (tax_amount >= 0),
  total_amount numeric(12, 2) not null check (total_amount >= 0),
  coupon_id uuid references public.coupons(id) on delete set null,
  coupon_code text,
  customer_name text not null,
  customer_email citext not null,
  customer_phone text not null,
  shipping_address_snapshot jsonb not null,
  customer_notes text,
  admin_notes text,
  courier_name text,
  tracking_number text,
  inventory_deducted boolean not null default false,
  confirmed_at timestamptz,
  shipped_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz,
  returned_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_orders_user on public.orders (user_id, created_at desc);
create index if not exists idx_orders_status on public.orders (status, created_at desc);
create index if not exists idx_orders_created_at on public.orders (created_at desc);
create index if not exists idx_orders_email on public.orders (customer_email);
create index if not exists idx_orders_phone on public.orders (customer_phone);

-- ----------------------------------------------------------------------------
-- 13. order_items
-- ----------------------------------------------------------------------------
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  variant_id uuid references public.product_variants(id) on delete set null,
  product_name text not null,
  product_type public.product_type_enum not null,
  department public.department_type not null,
  sku text not null,
  size text not null,
  color text not null,
  image_url text,
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  quantity integer not null check (quantity > 0),
  line_total numeric(12, 2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_order_items_order on public.order_items (order_id);
create index if not exists idx_order_items_product on public.order_items (product_id);

-- ----------------------------------------------------------------------------
-- 13b. order_status_history
-- ----------------------------------------------------------------------------
create table if not exists public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  from_status public.order_status_enum,
  to_status public.order_status_enum not null,
  note text,
  changed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_order_history_order on public.order_status_history (order_id, created_at asc);

-- ----------------------------------------------------------------------------
-- 14. payments
-- ----------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  provider public.payment_method_enum not null,
  provider_reference text,
  amount numeric(12, 2) not null check (amount >= 0),
  currency text not null default 'PKR',
  status public.payment_status_enum not null default 'pending',
  raw_webhook_payload jsonb,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_payments_order on public.payments (order_id);
create index if not exists idx_payments_provider_ref on public.payments (provider, provider_reference);

-- ----------------------------------------------------------------------------
-- 15. reviews
-- ----------------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  order_id uuid references public.orders(id) on delete set null,
  reviewer_name text not null default '',
  rating integer not null check (rating >= 1 and rating <= 5),
  title text,
  comment text not null,
  is_verified_purchase boolean not null default false,
  is_approved boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, user_id)
);

create index if not exists idx_reviews_product on public.reviews (product_id, is_approved, created_at desc);

-- ----------------------------------------------------------------------------
-- 16. wishlists
-- ----------------------------------------------------------------------------
create table if not exists public.wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, product_id)
);

-- ----------------------------------------------------------------------------
-- 17. store_settings (singleton row id = 1)
-- ----------------------------------------------------------------------------
create table if not exists public.store_settings (
  id integer primary key default 1 check (id = 1),
  store_name text not null default 'W.N. FASHION',
  tagline text not null default 'Modern Apparel & Footwear for Men, Women & Kids',
  support_email text not null default '',
  support_phone text not null default '',
  whatsapp_number text not null default '',
  store_address text not null default '',
  currency_code text not null default 'PKR',
  currency_symbol text not null default 'Rs.',
  default_shipping_fee numeric(12, 2) not null default 250 check (default_shipping_fee >= 0),
  free_shipping_threshold numeric(12, 2) not null default 5000 check (free_shipping_threshold >= 0),
  tax_percent numeric(5, 2) not null default 0 check (tax_percent >= 0 and tax_percent <= 50),
  cod_enabled boolean not null default true,
  online_payment_enabled boolean not null default false,
  payment_provider text not null default 'safepay' check (payment_provider in ('safepay', 'jazzcash', 'easypaisa')),
  announcement_text text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.store_settings (id) values (1) on conflict (id) do nothing;

-- ----------------------------------------------------------------------------
-- 18. contact_messages
-- ----------------------------------------------------------------------------
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email citext not null,
  phone text,
  subject text not null default '',
  message text not null,
  status text not null default 'new' check (status in ('new', 'read', 'replied', 'archived')),
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- Attach updated_at triggers
-- ----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'users','customer_profiles','admin_users','categories','products',
    'product_variants','inventory','addresses','carts','cart_items',
    'coupons','orders','payments','reviews','store_settings'
  ]
  loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', t, t);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- Sync auth.users -> public.users & public.customer_profiles
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_full_name text;
  v_phone text;
begin
  v_full_name := coalesce(new.raw_user_meta_data->>'full_name', '');
  v_phone := new.raw_user_meta_data->>'phone';

  insert into public.users (id, email, full_name, phone)
  values (new.id, new.email, v_full_name, v_phone)
  on conflict (id) do update
    set email = excluded.email,
        full_name = case when excluded.full_name <> '' then excluded.full_name else public.users.full_name end,
        phone = coalesce(excluded.phone, public.users.phone);

  insert into public.customer_profiles (user_id, full_name, phone)
  values (new.id, v_full_name, v_phone)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();
