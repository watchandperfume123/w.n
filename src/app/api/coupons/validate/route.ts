import { NextResponse } from "next/server";
import { z } from "zod";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { calculateCouponDiscount } from "@/lib/pricing";
import type { Coupon } from "@/lib/types";

const validateSchema = z.object({
  code: z.string().trim().min(1, "Coupon code is required"),
  items: z.array(
    z.object({
      variant_id: z.string().uuid(),
      quantity: z.number().int().min(1).max(50),
    })
  ).min(1),
});

export async function POST(req: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }
  try {
    const body = await req.json();
    const parsed = validateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid coupon request." },
        { status: 400 }
      );
    }

    const db = createAdminSupabaseClient();
    const { data: coupon, error: couponErr } = await db
      .from("coupons")
      .select("*")
      .ilike("code", parsed.data.code)
      .maybeSingle();

    if (couponErr || !coupon) {
      return NextResponse.json({ error: "Coupon code was not found." }, { status: 404 });
    }

    const variantIds = parsed.data.items.map((i) => i.variant_id);
    const { data: variants } = await db
      .from("product_variants")
      .select("id, price_override, products!inner(product_type, base_price, discount_percent)")
      .in("id", variantIds);

    let clothingSubtotal = 0;
    let shoesSubtotal = 0;

    for (const item of parsed.data.items) {
      const v = (variants || []).find((row) => row.id === item.variant_id);
      if (!v) continue;
      const prod = Array.isArray(v.products) ? v.products[0] : v.products;
      const base = Number(v.price_override ?? prod.base_price ?? 0);
      const pct = Number(prod.discount_percent ?? 0);
      const unit = pct > 0 ? Math.round(base * (1 - pct / 100) * 100) / 100 : base;
      const line = unit * item.quantity;
      if (prod.product_type === "clothing") clothingSubtotal += line;
      else shoesSubtotal += line;
    }

    const result = calculateCouponDiscount(coupon as Coupon, clothingSubtotal, shoesSubtotal);
    if (!result.valid) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }

    return NextResponse.json({
      valid: true,
      code: coupon.code,
      discountAmount: result.discountAmount,
      description: coupon.description,
    });
  } catch {
    return NextResponse.json({ error: "Unable to validate coupon." }, { status: 500 });
  }
}
