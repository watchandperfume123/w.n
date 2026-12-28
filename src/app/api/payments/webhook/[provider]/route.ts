import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { getWebhookSecret, verifyHmacSignature } from "@/lib/payments";
import type { PaymentMethod } from "@/lib/types";

export async function POST(
  req: Request,
  context: { params: Promise<{ provider: string }> }
) {
  const { provider } = await context.params;
  if (provider !== "safepay" && provider !== "jazzcash" && provider !== "easypaisa") {
    return NextResponse.json({ error: "Unsupported payment provider." }, { status: 400 });
  }

  const secret = getWebhookSecret(provider as Exclude<PaymentMethod, "cod">);
  if (!secret) {
    return NextResponse.json(
      { error: "Webhook secret is not configured for this provider." },
      { status: 503 }
    );
  }

  const rawBody = await req.text();
  const signature =
    req.headers.get("x-sfpy-signature") ||
    req.headers.get("x-webhook-signature") ||
    req.headers.get("x-signature") ||
    "";

  if (!verifyHmacSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const orderRef = String(
    payload.order_number ||
      payload.order_id ||
      (payload.data as Record<string, unknown> | undefined)?.order_id ||
      ""
  ).trim();
  const eventState = String(
    payload.state ||
      payload.status ||
      (payload.data as Record<string, unknown> | undefined)?.state ||
      ""
  ).toLowerCase();
  const providerReference = String(
    payload.reference ||
      payload.tracker ||
      (payload.data as Record<string, unknown> | undefined)?.tracker ||
      ""
  );

  if (!orderRef) {
    return NextResponse.json({ error: "Missing order reference." }, { status: 400 });
  }

  const isPaid = eventState === "paid" || eventState === "succeeded" || eventState === "completed";
  const isFailed = eventState === "failed" || eventState === "cancelled";

  const db = createAdminSupabaseClient();
  const { data: order } = await db
    .from("orders")
    .select("id, order_number, payment_status")
    .eq("order_number", orderRef)
    .maybeSingle();

  if (!order) {
    return NextResponse.json({ error: "Order not found." }, { status: 404 });
  }

  const nextPaymentStatus = isPaid ? "paid" : isFailed ? "failed" : "awaiting_verification";

  await db
    .from("payments")
    .update({
      status: nextPaymentStatus,
      provider_reference: providerReference || null,
      raw_webhook_payload: payload,
      verified_at: isPaid ? new Date().toISOString() : null,
    })
    .eq("order_id", order.id)
    .eq("provider", provider);

  await db
    .from("orders")
    .update({ payment_status: nextPaymentStatus })
    .eq("id", order.id);

  return NextResponse.json({ ok: true, order_number: order.order_number, status: nextPaymentStatus });
}
