/**
 * W.N. FASHION - End-to-End Live Supabase Workflow Verification
 * Runs the full 10-step business workflow for BOTH Clothing and Shoes against
 * a real Supabase database configured in .env.local.
 *
 * Usage:
 *   npm run test:e2e
 */
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import fs from "fs";
import path from "path";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    const val = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnvLocal();

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey || url.includes("YOUR_PROJECT_REF")) {
  console.error(
    "ERROR: Configure NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local before running test:e2e."
  );
  process.exit(1);
}

const db = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function assert(cond: unknown, message: string) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${message}`);
}

async function runFlowForType(productType: "clothing" | "shoes") {
  const tag = `${productType.toUpperCase()}-${Date.now()}`;
  const size = productType === "shoes" ? "42" : "M";
  const sku = `E2E-${tag}-${size}`;
  const initialStock = 10;
  const orderQty = 2;

  console.log(`\n=== Running 10-step E2E workflow for ${productType.toUpperCase()} ===`);

  // 1. Admin creates product + variant + inventory
  const { data: product, error: prodErr } = await db
    .from("products")
    .insert({
      name: `E2E Test ${productType} ${tag}`,
      slug: `e2e-${productType}-${Date.now()}`,
      product_type: productType,
      department: "men",
      sku_prefix: `E2E-${tag}`,
      description: "Automated E2E verification record",
      base_price: 3000,
      discount_percent: 10,
      is_active: true,
    })
    .select("*")
    .single();
  assert(!prodErr && product, `Step 1 failed: ${prodErr?.message}`);

  const { data: variant, error: varErr } = await db
    .from("product_variants")
    .insert({
      product_id: product.id,
      sku,
      size,
      color: "Black",
      color_hex: "#111110",
      is_active: true,
    })
    .select("*")
    .single();
  assert(!varErr && variant, `Step 1 variant failed: ${varErr?.message}`);

  await db.from("inventory").insert({
    variant_id: variant.id,
    stock_quantity: initialStock,
    reserved_quantity: 0,
    low_stock_threshold: 3,
  });
  console.log(`  [1] Admin added ${productType} product (${sku}) with stock=${initialStock}`);

  // 2 & 3. Product visible & variant selectable
  const { data: fetched } = await db
    .from("products")
    .select("id, product_variants(id, size, color, sku)")
    .eq("id", product.id)
    .eq("is_active", true)
    .single();
  assert(fetched && fetched.product_variants.length === 1, "Step 2/3 failed: product not visible");
  console.log(`  [2-3] Verified storefront query returns product with size=${size}, color=Black`);

  // 4 & 5 & 6. Atomic order creation (server-side price/stock/idempotency)
  const idempotencyKey = `e2e-${crypto.randomUUID()}`;
  const { data: orderRes, error: orderErr } = await db.rpc("create_order_atomic", {
    p_user_id: null,
    p_idempotency_key: idempotencyKey,
    p_payment_method: "cod",
    p_customer_name: "E2E Customer",
    p_customer_email: "e2e-verify@example.com",
    p_customer_phone: "03001234567",
    p_shipping_address: {
      recipient_name: "E2E Customer",
      phone: "03001234567",
      street_line1: "Test Street 1",
      city: "Lahore",
      province: "Punjab",
      country: "Pakistan",
    },
    p_customer_notes: "E2E verification",
    p_coupon_code: null,
    p_items: [{ variant_id: variant.id, quantity: orderQty }],
  });
  assert(!orderErr && orderRes?.order_number, `Step 5/6 failed: ${orderErr?.message}`);
  console.log(`  [4-6] Order saved in Supabase: ${orderRes.order_number}`);

  // Verify duplicate prevention
  const { data: dupRes } = await db.rpc("create_order_atomic", {
    p_user_id: null,
    p_idempotency_key: idempotencyKey,
    p_payment_method: "cod",
    p_customer_name: "E2E Customer",
    p_customer_email: "e2e-verify@example.com",
    p_customer_phone: "03001234567",
    p_shipping_address: {
      recipient_name: "E2E Customer",
      phone: "03001234567",
      street_line1: "Test Street 1",
      city: "Lahore",
      province: "Punjab",
      country: "Pakistan",
    },
    p_customer_notes: null,
    p_coupon_code: null,
    p_items: [{ variant_id: variant.id, quantity: orderQty }],
  });
  assert(dupRes?.duplicate === true, "Duplicate order submission was NOT prevented!");
  console.log(`  [6b] Verified idempotency prevented duplicate order`);

  // Check reservation before confirm
  const { data: invReserved } = await db
    .from("inventory")
    .select("stock_quantity, reserved_quantity")
    .eq("variant_id", variant.id)
    .single();
  assert(
    invReserved?.reserved_quantity === orderQty && invReserved.stock_quantity === initialStock,
    `Expected reserved=${orderQty}, stock=${initialStock}`
  );

  // 7 & 8. Admin reads & confirms order
  const { data: confirmRes, error: confirmErr } = await db.rpc("transition_order_status", {
    p_order_id: orderRes.order_id,
    p_new_status: "Confirmed",
    p_actor_user_id: null,
    p_note: "E2E admin confirmation",
  });
  assert(!confirmErr && confirmRes?.status === "Confirmed", `Step 8 failed: ${confirmErr?.message}`);
  console.log(`  [7-8] Admin confirmed order ${orderRes.order_number}`);

  // 9. Customer sees updated order status & history
  const { data: tracked } = await db
    .from("orders")
    .select("status, order_status_history(to_status)")
    .eq("id", orderRes.order_id)
    .single();
  assert(tracked?.status === "Confirmed", "Step 9 failed: status not updated");
  console.log(`  [9] Customer tracking shows status=Confirmed with ${tracked.order_status_history.length} timeline events`);

  // 10. Inventory permanently deducted & reservation cleared
  const { data: invFinal } = await db
    .from("inventory")
    .select("stock_quantity, reserved_quantity")
    .eq("variant_id", variant.id)
    .single();
  assert(
    invFinal?.stock_quantity === initialStock - orderQty && invFinal.reserved_quantity === 0,
    `Step 10 failed: got stock=${invFinal?.stock_quantity}, reserved=${invFinal?.reserved_quantity}`
  );
  console.log(`  [10] Inventory correctly updated: stock=${invFinal.stock_quantity}, reserved=${invFinal.reserved_quantity}`);

  // Clean up test records so production DB stays clean
  await db.from("orders").delete().eq("id", orderRes.order_id);
  await db.from("products").delete().eq("id", product.id);
  console.log(`  [cleanup] Removed temporary E2E ${productType} records.`);
}

async function main() {
  await runFlowForType("clothing");
  await runFlowForType("shoes");
  console.log("\nALL LIVE SUPABASE E2E CHECKS PASSED FOR CLOTHING & SHOES.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
