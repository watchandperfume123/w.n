import { NextResponse } from "next/server";
import { z } from "zod";
import { AuthError, requireUser } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

const profileUpdateSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(25).nullable().optional(),
  date_of_birth: z.string().nullable().optional(),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say"]).nullable().optional(),
  marketing_opt_in: z.boolean().optional(),
});

export async function GET() {
  try {
    const ctx = await requireUser();
    const db = createAdminSupabaseClient();
    const { data } = await db
      .from("customer_profiles")
      .select("*")
      .eq("user_id", ctx.user.id)
      .maybeSingle();
    return NextResponse.json({
      user: ctx.user,
      profile: data || { user_id: ctx.user.id, full_name: ctx.user.fullName, phone: ctx.user.phone },
    });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "Failed to load profile." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const ctx = await requireUser();
    const body = await req.json();
    const parsed = profileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid profile details." },
        { status: 400 }
      );
    }
    const db = createAdminSupabaseClient();
    await db
      .from("users")
      .update({ full_name: parsed.data.full_name, phone: parsed.data.phone ?? null })
      .eq("id", ctx.user.id);

    const { data, error } = await db
      .from("customer_profiles")
      .upsert(
        {
          user_id: ctx.user.id,
          full_name: parsed.data.full_name,
          phone: parsed.data.phone ?? null,
          date_of_birth: parsed.data.date_of_birth || null,
          gender: parsed.data.gender || null,
          marketing_opt_in: parsed.data.marketing_opt_in ?? false,
        },
        { onConflict: "user_id" }
      )
      .select("*")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ profile: data });
  } catch (err) {
    if (err instanceof AuthError) return NextResponse.json({ error: err.message }, { status: err.status });
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }
}
