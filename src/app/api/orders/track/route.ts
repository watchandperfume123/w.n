import { NextResponse } from "next/server";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { trackOrderSchema } from "@/lib/validation";

export async function POST(req: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Order tracking requires a configured database connection." },
      { status: 503 }
    );
  }
  try {
    const body = await req.json();
    const parsed = trackOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please enter order number and email/phone." },
        { status: 400 }
      );
    }

    const db = createAdminSupabaseClient();
    const orderNum = parsed.data.order_number.toUpperCase();
    const contact = parsed.data.contact.trim().toLowerCase();

    const { data: order, error } = await db
      .from("orders")
      .select(`
        id, order_number, status, payment_method, payment_status,
        subtotal, discount_amount, shipping_fee, tax_amount, total_amount,
        customer_name, customer_email, customer_phone,
        shipping_address_snapshot, courier_name, tracking_number,
        confirmed_at, shipped_at, delivered_at, cancelled_at, returned_at,
        created_at, updated_at,
        order_items ( id, product_name, product_type, sku, size, color, image_url, unit_price, quantity, line_total ),
        order_status_history ( id, from_status, to_status, note, created_at )
      `)
      .eq("order_number", orderNum)
      .maybeSingle();

    if (error || !order) {
      return NextResponse.json({ error: "No order matched that order number and contact." }, { status: 404 });
    }

    const emailMatch = String(order.customer_email || "").toLowerCase() === contact;
    const digitsOrder = String(order.customer_phone || "").replace(/[^\d]/g, "");
    const digitsInput = contact.replace(/[^\d]/g, "");
    const phoneMatch = digitsInput.length >= 7 && digitsOrder.endsWith(digitsInput.slice(-7));

    if (!emailMatch && !phoneMatch) {
      return NextResponse.json({ error: "No order matched that order number and contact." }, { status: 404 });
    }

    const history = (order.order_status_history || []).slice().sort(
      (a: { created_at: string }, b: { created_at: string }) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

    return NextResponse.json({ order: { ...order, order_status_history: history } });
  } catch {
    return NextResponse.json({ error: "Unable to look up order right now." }, { status: 500 });
  }
}
