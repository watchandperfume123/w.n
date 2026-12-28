import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireUser } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getEffectiveUnitPrice, getVariantInventory } from "@/lib/utils";
import type { CartClientItem, ProductVariant } from "@/lib/types";

const syncSchema = z.object({
  items: z.array(
    z.object({
      variantId: z.string().uuid(),
      quantity: z.number().int().min(1).max(50),
    })
  ),
});

async function getOrCreateCartId(db: ReturnType<typeof createAdminSupabaseClient>, userId: string) {
  const { data: existing } = await db
    .from("carts")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();
  if (existing) return existing.id;

  const { data: created, error } = await db
    .from("carts")
    .insert({ user_id: userId })
    .select("id")
    .single();
  if (error) throw error;
  return created.id;
}

export async function GET() {
  try {
    const ctx = await requireUser();
    const db = createAdminSupabaseClient();
    const cartId = await getOrCreateCartId(db, ctx.user.id);

    const { data: rows } = await db
      .from("cart_items")
      .select(`
        quantity,
        product_variants!inner (
          id, sku, size, color, color_hex, price_override, is_active,
          inventory ( id, variant_id, stock_quantity, reserved_quantity, low_stock_threshold, updated_at ),
          products!inner (
            id, name, slug, product_type, department, base_price, discount_percent, is_active,
            product_images ( url, is_primary, sort_order )
          )
        )
      `)
      .eq("cart_id", cartId);

    const items: CartClientItem[] = [];
    for (const row of rows || []) {
      const vRaw = Array.isArray(row.product_variants)
        ? row.product_variants[0]
        : row.product_variants;
      if (!vRaw || !vRaw.is_active) continue;
      const pRaw = Array.isArray(vRaw.products) ? vRaw.products[0] : vRaw.products;
      if (!pRaw || !pRaw.is_active) continue;

      const inv = getVariantInventory(vRaw as unknown as ProductVariant);
      const pricing = getEffectiveUnitPrice(
        Number(pRaw.base_price),
        Number(pRaw.discount_percent),
        vRaw.price_override
      );
      const imgs = (pRaw.product_images || []).slice().sort(
        (a: { is_primary: boolean; sort_order: number }, b: { is_primary: boolean; sort_order: number }) =>
          Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order
      );

      items.push({
        variantId: vRaw.id,
        productId: pRaw.id,
        slug: pRaw.slug,
        name: pRaw.name,
        productType: pRaw.product_type,
        department: pRaw.department,
        sku: vRaw.sku,
        size: vRaw.size,
        color: vRaw.color,
        colorHex: vRaw.color_hex,
        unitPrice: pricing.unitPrice,
        originalPrice: pricing.originalPrice,
        imageUrl: imgs[0]?.url || null,
        quantity: Math.min(row.quantity, Math.max(inv.availableQuantity, 0) || row.quantity),
        maxStock: inv.availableQuantity,
      });
    }

    return NextResponse.json({ items });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load cart." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireUser();
    const body = await req.json();
    const parsed = syncSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cart items." }, { status: 400 });
    }

    const db = createAdminSupabaseClient();
    const cartId = await getOrCreateCartId(db, ctx.user.id);

    await db.from("cart_items").delete().eq("cart_id", cartId);

    if (parsed.data.items.length > 0) {
      const uniqueMap = new Map<string, number>();
      for (const item of parsed.data.items) {
        uniqueMap.set(item.variantId, Math.min((uniqueMap.get(item.variantId) || 0) + item.quantity, 50));
      }
      const rows = Array.from(uniqueMap.entries()).map(([variant_id, quantity]) => ({
        cart_id: cartId,
        variant_id,
        quantity,
      }));
      await db.from("cart_items").insert(rows);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to sync cart." }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const ctx = await requireUser();
    const db = createAdminSupabaseClient();
    const { data: cart } = await db
      .from("carts")
      .select("id")
      .eq("user_id", ctx.user.id)
      .maybeSingle();
    if (cart) {
      await db.from("cart_items").delete().eq("cart_id", cart.id);
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to clear cart." }, { status: 500 });
  }
}
