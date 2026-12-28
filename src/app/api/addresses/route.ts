import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireUser } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { shippingAddressSchema } from "@/lib/validation";

const createAddressSchema = shippingAddressSchema.extend({
  label: z.string().trim().min(1).max(40).default("Home"),
  is_default: z.boolean().default(false),
});

export async function GET() {
  try {
    const ctx = await requireUser();
    const db = createAdminSupabaseClient();
    const { data, error } = await db
      .from("addresses")
      .select("*")
      .eq("user_id", ctx.user.id)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ addresses: data || [] });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "Failed to load addresses." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ctx = await requireUser();
    const body = await req.json();
    const parsed = createAddressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid address." },
        { status: 400 }
      );
    }
    const db = createAdminSupabaseClient();
    if (parsed.data.is_default) {
      await db.from("addresses").update({ is_default: false }).eq("user_id", ctx.user.id);
    }
    const { data, error } = await db
      .from("addresses")
      .insert({ ...parsed.data, user_id: ctx.user.id })
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ address: data }, { status: 201 });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "Failed to save address." }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const ctx = await requireUser();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Address ID required." }, { status: 400 });
    const db = createAdminSupabaseClient();
    await db.from("addresses").delete().eq("id", id).eq("user_id", ctx.user.id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "Failed to delete address." }, { status: 500 });
  }
}
