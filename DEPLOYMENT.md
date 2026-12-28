# W.N. FASHION — Deployment, Setup & Operations Guide

Follow these steps in order to deploy **W.N. FASHION** to production on **Supabase** and **Vercel**.

---

## 1. Create & Configure Supabase Project

1. Sign in to [https://supabase.com/dashboard](https://supabase.com/dashboard) and create a new project (recommended region: **Singapore `ap-southeast-1`** for lowest latency to Pakistan).
2. Save your database password securely.
3. Open **SQL Editor** and run these migration files **in exact order**:
   1. `supabase/migrations/001_initial_schema.sql`
   2. `supabase/migrations/002_rls_and_storage.sql`
   3. `supabase/migrations/003_functions_and_rpcs.sql`
   4. *(Optional)* `supabase/seed_categories.sql` — inserts starter Men/Women/Kids clothing & shoes categories only (**zero fake products or orders**).
4. Verify in **Storage** that the public bucket `product-images` exists (created by migration `002`).
5. Verify in **Authentication -> Providers** that **Email** sign-in is enabled.
   - Set **Site URL** to your production domain (e.g., `https://www.wnfashion.pk`).
   - Add redirect URLs for both production and preview Vercel URLs.

---

## 2. Environment Variables

Copy `.env.example` to `.env.local` locally, and add the exact same variables in **Vercel -> Project Settings -> Environment Variables**:

| Variable | Required | Scope | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Yes | Public | Live base URL (no trailing slash) |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Public | Supabase Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public | Supabase `anon` public key (RLS enforced) |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | **Server Only** | Trusted backend operations. **NEVER prefix with `NEXT_PUBLIC_`** |
| `NEXT_PUBLIC_STORE_NAME` | No | Public | Fallback display name (`W.N. FASHION`) |
| `NEXT_PUBLIC_WHATSAPP_NUMBER` | No | Public | Digits with country code (e.g. `923001234567`) |
| `RESEND_API_KEY` | Optional | Server Only | Enables order confirmation, status update & contact alert emails |
| `EMAIL_FROM` | Optional | Server Only | Verified sender e.g. `W.N. FASHION <orders@yourdomain.com>` |
| `ADMIN_NOTIFICATION_EMAIL` | Optional | Server Only | Receives new order & contact alerts |
| `SAFEPAY_ENVIRONMENT` / `API_KEY` / `SECRET_KEY` / `WEBHOOK_SECRET` | Optional | Server Only | Safepay Pakistan gateway |
| `JAZZCASH_ENVIRONMENT` / `MERCHANT_ID` / `PASSWORD` / `INTEGRITY_SALT` | Optional | Server Only | JazzCash merchant gateway |
| `EASYPAISA_ENVIRONMENT` / `STORE_ID` / `HASH_KEY` / `SECRET_KEY` | Optional | Server Only | EasyPaisa merchant gateway |

---

## 3. Create Your First Admin Account (Zero Hardcoded Credentials)

1. Go to **Supabase Dashboard -> Authentication -> Users -> Add User** (or register via `/register`).
2. Copy the newly created user's **UUID** (`id`) and **email**.
3. Run the following SQL in **Supabase SQL Editor**:

```sql
insert into public.admin_users (user_id, email, full_name, role, is_active)
values (
  'PASTE-AUTH-USER-UUID-HERE',
  'admin@yourdomain.com',
  'W.N. FASHION Owner',
  'super_admin',
  true
)
on conflict (user_id) do update
  set role = 'super_admin', is_active = true;
```

4. Sign in at **`/admin/login`** with that email and password.
5. Regular customer accounts are strictly blocked from `/admin` and all `/api/admin/*` routes.

---

## 4. Deploy to Vercel

1. Push this project directory to a private GitHub repository.
2. Open [https://vercel.com/new](https://vercel.com/new) and import the repository.
3. Framework preset: **Next.js** (region `sin1` is preconfigured in `vercel.json`).
4. Add every required environment variable from Section 2.
5. Click **Deploy**.
6. After deployment finishes, open:
   - `https://YOUR_DOMAIN/api/health` — verify `"status": "ok"` and `"database_reachable": true`.
   - `https://YOUR_DOMAIN/admin/login` — sign in and configure **Store Settings** (phone, WhatsApp, shipping fee, free shipping threshold, announcement).

---

## 5. Pakistani Online Payment Gateway Webhooks

Cash on Delivery (`cod`) works out of the box.

When you activate a merchant account (recommended: **Safepay** for Visa/Mastercard & wallets in Pakistan):
1. Set the provider's environment variables in Vercel.
2. Configure the webhook URL inside your merchant dashboard:
   - `https://YOUR_DOMAIN/api/payments/webhook/safepay`
   - `https://YOUR_DOMAIN/api/payments/webhook/jazzcash`
   - `https://YOUR_DOMAIN/api/payments/webhook/easypaisa`
3. Toggle **Enable Online Payment Option** inside **Admin -> Store Settings**.
4. Payments remain `awaiting_verification` until the gateway delivers a cryptographically verified HMAC-SHA256 webhook signature confirming payment success.

---

## 6. Database Backup Recommendations

1. **Supabase Automated Backups**: Enable daily backups (Pro plan) and **Point-in-Time Recovery (PITR)** once live sales grow.
2. **Weekly Off-Site Export**: Schedule a weekly `pg_dump` encrypted backup to secure cloud storage (S3 / Google Drive / Backblaze B2):
   ```bash
   pg_dump "$SUPABASE_DB_URL" --format=custom --no-owner --no-acl -f wn-fashion-$(date +%Y%m%d).dump
   ```
3. **Storage Backup**: Periodically mirror the `product-images` Supabase Storage bucket.
4. **Restore Drill**: Test restoring a dump to a staging Supabase project once per quarter.

---

## 7. Verification & Testing Instructions

### Automated Unit & Validation Tests
```bash
npm test
npm run typecheck
npm run build
```

### Live End-to-End 10-Step Workflow (Clothing & Shoes)
Once `.env.local` points to your Supabase project with migrations applied:
```bash
npm run test:e2e
```
This script verifies:
1. Admin adds a Clothing product with size, color, SKU, and stock.
2. Product is live on the storefront query.
3. Variant (size & color) is selectable.
4. Order is created atomically via `create_order_atomic`.
5. Duplicate submission with the same idempotency key is prevented.
6. Order is persisted in Supabase and stock is reserved.
7. Admin sees the real order.
8. Admin confirms the order via `transition_order_status`.
9. Customer tracking reflects `Confirmed` with timeline history.
10. Physical stock is accurately deducted and reservation cleared.
11. Repeats the entire cycle for **Shoes**.
12. Cleans up temporary E2E records afterwards so production stays clean.

### Manual Browser Checklist
1. Open `/admin/clothing` and publish a Men's/Women's/Kids' garment with real image upload.
2. Open `/clothing`, filter by department/size/color, open product page, select size & color, add to bag.
3. Complete `/checkout` using **Cash on Delivery**.
4. Confirm order appears in `/admin/orders` -> open order -> click **Confirm** -> add courier & tracking # -> update to **Shipped** / **Delivered**.
5. Verify `/track-order` shows updated live timeline and `/admin/inventory` shows reduced stock & audit movement.
6. Repeat for **Shoes** via `/admin/shoes` and `/shoes`.
