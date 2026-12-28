import { NextResponse } from "next/server";
import { getSessionContext } from "@/lib/auth";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export async function GET(
  req: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  const { orderNumber } = await context.params;
  const { searchParams } = new URL(req.url);
  const contact = searchParams.get("contact")?.trim().toLowerCase();

  const ctx = await getSessionContext();
  const db = createAdminSupabaseClient();

  const { data: order, error } = await db
    .from("orders")
    .select(`
      *,
      order_items ( * ),
      order_status_history ( * )
    `)
    .eq("order_number", orderNumber.trim().toUpperCase())
    .maybeSingle();

  if (error || !order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const isOwner = ctx && order.user_id && order.user_id === ctx.user.id;
  const isAdmin = Boolean(ctx?.admin);
  const normalizedPhone = (order.customer_phone || "").replace(/[^\d]/g, "");
  const normalizedContactPhone = (contact || "").replace(/[^\d]/g, "");
  const contactMatches = Boolean(
    contact &&
      (String(order.customer_email || "").toLowerCase() === contact ||
        (normalizedContactPhone.length >= 7 &&
          normalizedPhone.endsWith(normalizedContactPhone.slice(-7))))
  );

  if (!isOwner && !isAdmin && !contactMatches) {
    return NextResponse.json(
      { error: "Sign in or provide the matching email/phone to view this order." },
      { status: 403 }
    );
  }

  // Sort history chronologically
  const history = (order.order_status_history || []).slice().sort(
    (a: { created_at: string }, b: { created_at: string }) =>
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
  );

  return NextResponse.json({
    order: {
      ...order,
      admin_notes: isAdmin ? order.admin_notes : null,
      order_status_history: history,
    },
  });
}
