import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { updateOrderStatusSchema } from "@/lib/validation";
import { extractDatabaseError } from "@/lib/utils";
import { sendOrderStatusUpdateEmail } from "@/lib/email";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin();
    const { id } = await context.params;
    const db = createAdminSupabaseClient();

    const { data: order, error } = await db
      .from("orders")
      .select(`
        *,
        order_items ( * ),
        order_status_history ( * ),
        payments ( * )
      `)
      .eq("id", id)
      .maybeSingle();

    if (error || !order) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const history = (order.order_status_history || []).slice().sort(
      (a: { created_at: string }, b: { created_at: string }) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );

    return NextResponse.json({ order: { ...order, order_status_history: history } });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load order." }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const ctx = await requireAdmin(["super_admin", "manager", "support"]);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateOrderStatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid status update." },
        { status: 400 }
      );
    }

    const db = createAdminSupabaseClient();
    const { data: existing } = await db
      .from("orders")
      .select("id, order_number, status, customer_name, customer_email")
      .eq("id", id)
      .maybeSingle();
    if (!existing) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    const { data: result, error } = await db.rpc("transition_order_status", {
      p_order_id: id,
      p_new_status: parsed.data.status,
      p_actor_user_id: ctx.user.id,
      p_note: parsed.data.note || `Updated to ${parsed.data.status} by admin`,
      p_courier_name: parsed.data.courier_name ?? null,
      p_tracking_number: parsed.data.tracking_number ?? null,
      p_admin_notes: parsed.data.admin_notes ?? null,
    });

    if (error) {
      return NextResponse.json(
        { error: extractDatabaseError(error, "Could not update order status.") },
        { status: 409 }
      );
    }

    if (existing.status !== parsed.data.status) {
      await sendOrderStatusUpdateEmail({
        orderNumber: existing.order_number,
        customerName: existing.customer_name,
        customerEmail: existing.customer_email,
        newStatus: parsed.data.status,
        note: parsed.data.note,
        courierName: parsed.data.courier_name,
        trackingNumber: parsed.data.tracking_number,
      });
    }

    return NextResponse.json({ result });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: extractDatabaseError(err) }, { status: 500 });
  }
}
