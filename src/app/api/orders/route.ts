import { NextResponse } from "next/server";
import { AuthError, getSessionContext, requireUser } from "@/lib/auth";
import { isServiceRoleConfigured, isSupabaseConfigured } from "@/lib/env";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createOrderSchema } from "@/lib/validation";
import { extractDatabaseError } from "@/lib/utils";
import { sendOrderConfirmationEmail } from "@/lib/email";

export async function GET() {
  try {
    const ctx = await requireUser();
    const db = createAdminSupabaseClient();
    const { data, error } = await db
      .from("orders")
      .select(`
        *,
        order_items ( * ),
        order_status_history ( * )
      `)
      .eq("user_id", ctx.user.id)
      .order("created_at", { ascending: false });

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });
    return NextResponse.json({ orders: data || [] });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load orders." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  if (!isSupabaseConfigured() || !isServiceRoleConfigured()) {
    return NextResponse.json(
      { error: "Order system is not connected to the database yet. Please configure Supabase credentials." },
      { status: 503 }
    );
  }

  try {
    const body = await req.json();
    const parsed = createOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Please review your checkout details." },
        { status: 400 }
      );
    }

    const session = await getSessionContext();
    const db = createAdminSupabaseClient();

    const { data: rpcResult, error: rpcError } = await db.rpc("create_order_atomic", {
      p_user_id: session?.user.id ?? null,
      p_idempotency_key: parsed.data.idempotency_key,
      p_payment_method: parsed.data.payment_method,
      p_customer_name: parsed.data.customer_name,
      p_customer_email: parsed.data.customer_email,
      p_customer_phone: parsed.data.customer_phone,
      p_shipping_address: parsed.data.shipping_address,
      p_customer_notes: parsed.data.customer_notes || null,
      p_coupon_code: parsed.data.coupon_code || null,
      p_items: parsed.data.items,
    });

    if (rpcError) {
      const msg = extractDatabaseError(rpcError, "Order could not be placed.");
      const status =
        msg.toLowerCase().includes("stock") || msg.toLowerCase().includes("coupon") ? 409 : 400;
      return NextResponse.json({ error: msg }, { status });
    }

    const orderSummary = rpcResult as {
      duplicate: boolean;
      order_id: string;
      order_number: string;
      status: string;
      payment_method: string;
      payment_status: string;
      total_amount: number;
    };

    if (!orderSummary.duplicate) {
      const { data: settings } = await db
        .from("store_settings")
        .select("currency_symbol")
        .eq("id", 1)
        .maybeSingle();

      await sendOrderConfirmationEmail({
        orderNumber: orderSummary.order_number,
        customerName: parsed.data.customer_name,
        customerEmail: parsed.data.customer_email,
        paymentMethod: parsed.data.payment_method,
        totalAmount: Number(orderSummary.total_amount),
        currencySymbol: settings?.currency_symbol || "Rs.",
      });
    }

    return NextResponse.json(
      { order: orderSummary },
      { status: orderSummary.duplicate ? 200 : 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: extractDatabaseError(err, "Order creation failed.") },
      { status: 500 }
    );
  }
}
