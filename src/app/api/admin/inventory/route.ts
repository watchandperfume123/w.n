import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { inventoryAdjustSchema } from "@/lib/validation";
import { extractDatabaseError } from "@/lib/utils";

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type");
    const lowOnly = searchParams.get("lowOnly") === "true";

    const db = createAdminSupabaseClient();
    const [{ data: rows, error }, { data: movements }] = await Promise.all([
      db
        .from("inventory")
        .select(`
          id, variant_id, stock_quantity, reserved_quantity, low_stock_threshold, updated_at,
          product_variants!inner (
            id, sku, size, color, color_hex, is_active,
            products!inner ( id, name, slug, product_type, department, sku_prefix, base_price, is_active )
          )
        `)
        .order("updated_at", { ascending: false }),
      db
        .from("inventory_movements")
        .select(`
          id, variant_id, delta, balance_after, reason, reference_type, reference_id, created_at,
          product_variants ( sku, size, color, products ( name ) )
        `)
        .order("created_at", { ascending: false })
        .limit(40),
    ]);

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    let items = (rows || []).map((row) => {
      const v = Array.isArray(row.product_variants)
        ? row.product_variants[0]
        : row.product_variants;
      const p = Array.isArray(v?.products) ? v.products[0] : v?.products;
      const available = Math.max(Number(row.stock_quantity) - Number(row.reserved_quantity), 0);
      return {
        id: row.id,
        variant_id: row.variant_id,
        sku: v?.sku,
        size: v?.size,
        color: v?.color,
        color_hex: v?.color_hex,
        product_id: p?.id,
        product_name: p?.name,
        product_type: p?.product_type,
        department: p?.department,
        stock_quantity: row.stock_quantity,
        reserved_quantity: row.reserved_quantity,
        available_quantity: available,
        low_stock_threshold: row.low_stock_threshold,
        is_low: available <= Number(row.low_stock_threshold ?? 5),
        updated_at: row.updated_at,
      };
    });

    if (type === "clothing" || type === "shoes") {
      items = items.filter((i) => i.product_type === type);
    }
    if (lowOnly) {
      items = items.filter((i) => i.is_low);
    }

    return NextResponse.json({ items, movements: movements || [] });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load inventory." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireAdmin(["super_admin", "manager", "inventory_clerk"]);
    const body = await req.json();
    const parsed = inventoryAdjustSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid adjustment." },
        { status: 400 }
      );
    }

    const db = createAdminSupabaseClient();
    const { data, error } = await db.rpc("adjust_inventory", {
      p_variant_id: parsed.data.variant_id,
      p_delta: parsed.data.delta,
      p_reason: parsed.data.reason,
      p_actor_user_id: ctx.user.id,
      p_reference_type: "manual",
      p_reference_id: null,
    });

    if (error) {
      return NextResponse.json({ error: extractDatabaseError(error) }, { status: 400 });
    }
    return NextResponse.json({ result: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Inventory adjustment failed." }, { status: 500 });
  }
}
