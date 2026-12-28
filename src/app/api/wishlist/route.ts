import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireUser } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

const toggleSchema = z.object({ product_id: z.string().uuid() });

export async function GET() {
  try {
    const ctx = await requireUser();
    const db = createAdminSupabaseClient();
    const { data, error } = await db
      .from("wishlists")
      .select(`
        id, product_id, created_at,
        products (
          id, name, slug, product_type, department, base_price, compare_at_price, discount_percent, is_active,
          product_images ( url, alt_text, is_primary, sort_order ),
          product_variants (
            id, sku, size, color, color_hex, price_override, is_active,
            inventory ( stock_quantity, reserved_quantity, low_stock_threshold )
          )
        )
      `)
      .eq("user_id", ctx.user.id)
      .order("created_at", { ascending: false });

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ items: data || [] });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load wishlist." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireUser();
    const body = await req.json();
    const parsed = toggleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid product ID." }, { status: 400 });
    }
    const db = createAdminSupabaseClient();
    const { error } = await db
      .from("wishlists")
      .upsert(
        { user_id: ctx.user.id, product_id: parsed.data.product_id },
        { onConflict: "user_id,product_id" }
      );
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ saved: true }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Could not update wishlist." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const ctx = await requireUser();
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get("product_id");
    if (!productId) {
      return NextResponse.json({ error: "product_id is required." }, { status: 400 });
    }
    const db = createAdminSupabaseClient();
    await db
      .from("wishlists")
      .delete()
      .eq("user_id", ctx.user.id)
      .eq("product_id", productId);
    return NextResponse.json({ saved: false });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Could not remove item." }, { status: 500 });
  }
}
