import { NextResponse } from "next/server";
import { AuthError, requireUser } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { extractDatabaseError } from "@/lib/utils";
import { sendOrderStatusUpdateEmail } from "@/lib/email";

export async function POST(
  _req: Request,
  context: { params: Promise<{ orderNumber: string }> }
) {
  try {
    const ctx = await requireUser();
    const { orderNumber } = await context.params;
    const db = createAdminSupabaseClient();

    const { data: order } = await db
      .from("orders")
      .select("id, order_number, user_id, status, customer_name, customer_email")
      .eq("order_number", orderNumber.trim().toUpperCase())
      .maybeSingle();

    if (!order || order.user_id !== ctx.user.id) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    if (order.status !== "New") {
      return NextResponse.json(
        { error: "Only New orders can be self-cancelled. Please contact WhatsApp support." },
        { status: 400 }
      );
    }

    const { data, error } = await db.rpc("transition_order_status", {
      p_order_id: order.id,
      p_new_status: "Cancelled",
      p_actor_user_id: ctx.user.id,
      p_note: "Cancelled by customer before confirmation",
    });

    if (error) {
      return NextResponse.json({ error: extractDatabaseError(error) }, { status: 400 });
    }

    await sendOrderStatusUpdateEmail({
      orderNumber: order.order_number,
      customerName: order.customer_name,
      customerEmail: order.customer_email,
      newStatus: "Cancelled",
      note: "Cancelled upon your request.",
    });

    return NextResponse.json({ result: data });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Could not cancel order." }, { status: 500 });
  }
}
