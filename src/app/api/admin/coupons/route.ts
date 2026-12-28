import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { couponUpsertSchema } from "@/lib/validation";
import { extractDatabaseError } from "@/lib/utils";

export async function GET() {
  try {
    await requireAdmin();
    const db = createAdminSupabaseClient();
    const { data, error } = await db
      .from("coupons")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ coupons: data || [] });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load coupons." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    await requireAdmin(["super_admin", "manager"]);
    const body = await req.json();
    const parsed = couponUpsertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid coupon." },
        { status: 400 }
      );
    }
    const db = createAdminSupabaseClient();
    const { data, error } = await db
      .from("coupons")
      .insert({
        ...parsed.data,
        max_discount_amount: parsed.data.max_discount_amount ?? null,
        applies_to_type: parsed.data.applies_to_type ?? null,
        usage_limit: parsed.data.usage_limit ?? null,
        starts_at: parsed.data.starts_at || null,
        expires_at: parsed.data.expires_at || null,
      })
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: extractDatabaseError(error) }, { status: 400 });
    return NextResponse.json({ coupon: data }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to create coupon." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    await requireAdmin(["super_admin", "manager"]);
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) return NextResponse.json({ error: "Coupon ID required." }, { status: 400 });

    const db = createAdminSupabaseClient();
    const { data, error } = await db
      .from("coupons")
      .update({ is_active: Boolean(body.is_active) })
      .eq("id", id)
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ coupon: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update coupon." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    await requireAdmin(["super_admin", "manager"]);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Coupon ID required." }, { status: 400 });
    const db = createAdminSupabaseClient();
    await db.from("coupons").delete().eq("id", id);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to delete coupon." }, { status: 500 });
  }
}
