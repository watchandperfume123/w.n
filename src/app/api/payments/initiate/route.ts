import { NextResponse } from "next/server";
import { z } from "zod";
import { getPublicAppUrl, isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { initiateOnlinePayment } from "@/lib/payments";

const initSchema = z.object({
  order_number: z.string().trim().min(5),
  customer_email: z.string().email(),
});

export async function POST(req: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json({ error: "Database is not configured." }, { status: 503 });
  }

  try {
    const body = await req.json();
    const parsed = initSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payment request." }, { status: 400 });
    }

    const db = createAdminSupabaseClient();
    const { data: order } = await db
      .from("orders")
      .select("id, order_number, payment_method, payment_status, total_amount, customer_email, customer_phone")
      .eq("order_number", parsed.data.order_number.toUpperCase())
      .maybeSingle();

    if (!order || order.customer_email.toLowerCase() !== parsed.data.customer_email.toLowerCase()) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (order.payment_method === "cod") {
      return NextResponse.json({ error: "Cash on Delivery does not require online payment." }, { status: 400 });
    }
    if (order.payment_status === "paid") {
      return NextResponse.json({ error: "This order has already been paid." }, { status: 409 });
    }

    const appUrl = getPublicAppUrl();
    const result = await initiateOnlinePayment({
      provider: order.payment_method,
      orderNumber: order.order_number,
      amount: Number(order.total_amount),
      currency: "PKR",
      customerEmail: order.customer_email,
      customerPhone: order.customer_phone,
      returnUrl: `${appUrl}/checkout/confirmation/${encodeURIComponent(order.order_number)}?payment=verifying`,
      cancelUrl: `${appUrl}/checkout/confirmation/${encodeURIComponent(order.order_number)}?payment=cancelled`,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.message, code: result.code }, { status: 503 });
    }

    await db
      .from("payments")
      .update({
        provider_reference: result.providerReference,
        status: "awaiting_verification",
      })
      .eq("order_id", order.id)
      .eq("provider", order.payment_method);

    return NextResponse.json({ redirectUrl: result.redirectUrl, reference: result.providerReference });
  } catch {
    return NextResponse.json({ error: "Payment initiation failed." }, { status: 500 });
  }
}
