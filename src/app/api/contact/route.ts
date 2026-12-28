import { NextResponse } from "next/server";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { contactMessageSchema } from "@/lib/validation";
import { sendContactAlertEmail } from "@/lib/email";

export async function POST(req: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Contact service is not configured yet." },
      { status: 503 }
    );
  }
  try {
    const body = await req.json();
    const parsed = contactMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please check your message fields." },
        { status: 400 }
      );
    }

    const db = createAdminSupabaseClient();
    const { data, error } = await db
      .from("contact_messages")
      .insert({
        name: parsed.data.name,
        email: parsed.data.email,
        phone: parsed.data.phone || null,
        subject: parsed.data.subject,
        message: parsed.data.message,
      })
      .select("id")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    await sendContactAlertEmail(parsed.data);

    return NextResponse.json({ id: data.id, message: "Thank you. Your message has been received." }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not submit message." },
      { status: 500 }
    );
  }
}
