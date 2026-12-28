import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("q")?.trim().toLowerCase();

    const db = createAdminSupabaseClient();
    const [{ data: users }, { data: orders }] = await Promise.all([
      db
        .from("users")
        .select(`
          id, email, full_name, phone, is_active, created_at,
          customer_profiles ( gender, date_of_birth, marketing_opt_in, notes )
        `)
        .order("created_at", { ascending: false }),
      db
        .from("orders")
        .select("user_id, customer_email, total_amount, status, created_at"),
    ]);

    const statsByUser = new Map<
      string,
      { orderCount: number; totalSpent: number; lastOrderAt: string | null }
    >();

    for (const o of orders || []) {
      const key = o.user_id || `guest:${String(o.customer_email).toLowerCase()}`;
      const curr = statsByUser.get(key) || { orderCount: 0, totalSpent: 0, lastOrderAt: null };
      curr.orderCount += 1;
      if (o.status !== "Cancelled" && o.status !== "Returned") {
        curr.totalSpent += Number(o.total_amount || 0);
      }
      if (!curr.lastOrderAt || new Date(o.created_at) > new Date(curr.lastOrderAt)) {
        curr.lastOrderAt = o.created_at;
      }
      statsByUser.set(key, curr);
    }

    let customers = (users || []).map((u) => {
      const stat = statsByUser.get(u.id) || { orderCount: 0, totalSpent: 0, lastOrderAt: null };
      return {
        id: u.id,
        email: u.email,
        full_name: u.full_name || "Customer",
        phone: u.phone || "",
        is_active: u.is_active,
        created_at: u.created_at,
        order_count: stat.orderCount,
        total_spent: Math.round(stat.totalSpent),
        last_order_at: stat.lastOrderAt,
      };
    });

    if (search) {
      customers = customers.filter(
        (c) =>
          c.full_name.toLowerCase().includes(search) ||
          String(c.email).toLowerCase().includes(search) ||
          c.phone.toLowerCase().includes(search)
      );
    }

    return NextResponse.json({ customers });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load customers." }, { status: 500 });
  }
}
