import { NextResponse } from "next/server";
import { AuthError, requireUser } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { reviewCreateSchema } from "@/lib/validation";

export async function POST(
  req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const ctx = await requireUser();
    const { slug } = await context.params;
    const body = await req.json();
    const parsed = reviewCreateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid review." },
        { status: 400 }
      );
    }

    const db = createAdminSupabaseClient();
    const { data: product } = await db
      .from("products")
      .select("id")
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();
    if (!product) {
      return NextResponse.json({ error: "Product not found." }, { status: 404 });
    }

    // Check if customer has a delivered order containing this product
    const { data: deliveredOrderItems } = await db
      .from("order_items")
      .select("order_id, orders!inner(user_id, status)")
      .eq("product_id", product.id)
      .eq("orders.user_id", ctx.user.id)
      .eq("orders.status", "Delivered")
      .limit(1);

    const verifiedOrderId = deliveredOrderItems?.[0]?.order_id || null;

    const { data: review, error } = await db
      .from("reviews")
      .upsert(
        {
          product_id: product.id,
          user_id: ctx.user.id,
          order_id: verifiedOrderId,
          reviewer_name: ctx.user.fullName || ctx.user.email.split("@")[0],
          rating: parsed.data.rating,
          title: parsed.data.title || null,
          comment: parsed.data.comment,
          is_verified_purchase: Boolean(verifiedOrderId),
          is_approved: true,
        },
        { onConflict: "product_id,user_id" }
      )
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    return NextResponse.json({ review }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Could not save review." }, { status: 500 });
  }
}
