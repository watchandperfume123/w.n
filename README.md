# W.N. FASHION — Production E-Commerce Platform

A complete, real-world commercial e-commerce system built with **Next.js 15 (App Router, TypeScript)**, **Supabase PostgreSQL & Auth**, and ready for **Vercel** deployment.

## Architecture

1. **Customer Frontend (`src/app/(store)/*`)**
   - Editorial storefront for Men, Women, and Kids across **Clothing** and **Shoes**
   - Search, department tabs, category/size/color filters, sorting
   - Product details with size & color selector, live variant stock, gallery, and verified reviews
   - Shopping cart (DB-synced for signed-in users + local persistence for guests)
   - Persistent wishlist, customer registration & login, saved addresses, order history
   - Secure server-validated checkout with **Cash on Delivery (COD)**, coupon support, and idempotency duplicate-order prevention
   - Live order status tracking (`order_status_history` timeline + courier tracking)
   - Contact form (saved in Supabase `contact_messages`) & WhatsApp support

2. **Secure Backend & Database (`src/app/api/*`, `supabase/migrations/*`)**
   - Full normalized PostgreSQL schema covering all business tables: `users`, `customer_profiles`, `admin_users`, `categories`, `products`, `product_images`, `product_variants`, `inventory`, `inventory_movements`, `addresses`, `carts`, `cart_items`, `coupons`, `orders`, `order_items`, `order_status_history`, `payments`, `reviews`, `wishlists`, `store_settings`, `contact_messages`
   - Row Level Security (RLS) enabled on every table
   - Atomic PL/pgSQL RPCs (`create_order_atomic`, `transition_order_status`, `adjust_inventory`) with `FOR UPDATE` row locks
   - Server-only `SUPABASE_SERVICE_ROLE_KEY` isolated via `server-only`
   - Pakistani online payment gateway adapter (`Safepay`, `JazzCash`, `EasyPaisa`) with HMAC-SHA256 webhook verification — never fakes payment success
   - Optional **Resend** email notification integration

3. **Dedicated Admin Dashboard (`src/app/admin/*`)**
   - Protected strictly by Supabase Auth + active row in `admin_users` (zero hardcoded credentials)
   - Business overview KPIs & sales chart
   - Dedicated **Clothing Management** module (`/admin/clothing`)
   - Dedicated **Shoes Management** module (`/admin/shoes`)
   - **Inventory Management** with immutable stock movement audit log (`/admin/inventory`)
   - **Real Order Management** with search, date/status filters, printable invoice, status transitions, courier & tracking (`/admin/orders`)
   - Customer directory, Categories, Discounts/Coupons, Reports & CSV export, Store Settings & Contact Inbox

## Local Setup

```bash
npm install
cp .env.example .env.local
# Fill in NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
npm run dev
```

## Scripts

- `npm run dev` — Start local development server
- `npm run build` — Production build
- `npm run typecheck` — TypeScript strict check
- `npm test` — Run unit & validation tests (`vitest`)
- `npm run test:e2e` — Run full 10-step Clothing & Shoes E2E test against your live Supabase database

See **[DEPLOYMENT.md](./DEPLOYMENT.md)** for full Supabase migration, admin setup, Vercel deployment, backup, and testing instructions.
