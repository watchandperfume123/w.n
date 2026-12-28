import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { storeSettingsSchema } from "@/lib/validation";
import { getPaymentProviderStatus } from "@/lib/payments";
import { isEmailConfigured } from "@/lib/env";

export async function GET() {
  try {
    await requireAdmin();
    const db = createAdminSupabaseClient();
    const { data: settings } = await db
      .from("store_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    const { data: messages } = await db
      .from("contact_messages")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);

    return NextResponse.json({
      settings,
      messages: messages || [],
      integrations: {
        emailConfigured: isEmailConfigured(),
        safepay: getPaymentProviderStatus("safepay"),
        jazzcash: getPaymentProviderStatus("jazzcash"),
        easypaisa: getPaymentProviderStatus("easypaisa"),
      },
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load settings." }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    await requireAdmin(["super_admin", "manager"]);
    const body = await req.json();
    const parsed = storeSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid store settings." },
        { status: 400 }
      );
    }

    const db = createAdminSupabaseClient();
    const { data, error } = await db
      .from("store_settings")
      .upsert({ id: 1, ...parsed.data }, { onConflict: "id" })
      .select("*")
      .single();
    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ settings: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to update settings." }, { status: 500 });
  }
}
