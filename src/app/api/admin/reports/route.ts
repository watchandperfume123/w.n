import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export async function GET(req: Request) {
  try {
    await requireAdmin();
    const { searchParams } = new URL(req.url);
    const days = Math.min(Math.max(Number(searchParams.get("days") || 30), 7), 365);
    const since = new Date();
    since.setDate(since.getDate() - days);

    const db = createAdminSupabaseClient();
    const { data: orders, error } = await db
      .from("orders")
      .select(`
        id, order_number, status, payment_method, payment_status,
        subtotal, discount_amount, shipping_fee, total_amount, created_at,
        order_items ( product_name, product_type, department, sku, quantity, line_total )
      `)
      .gte("created_at", since.toISOString())
      .order("created_at", { ascending: true });

    if (error) return NextResponse.json({ error: error.message }, { status: 400 });

    const list = orders || [];
    let grossRevenue = 0;
    let totalOrders = list.length;
    let clothingRevenue = 0;
    let shoesRevenue = 0;
    const deptRevenue: Record<string, number> = { men: 0, women: 0, kids: 0 };
    const paymentBreakdown: Record<string, number> = {};
    const statusBreakdown: Record<string, number> = {};
    const productStats = new Map<string, { name: string; type: string; units: number; revenue: number }>();

    for (const o of list) {
      statusBreakdown[o.status] = (statusBreakdown[o.status] || 0) + 1;
      paymentBreakdown[o.payment_method] = (paymentBreakdown[o.payment_method] || 0) + 1;

      if (o.status === "Cancelled" || o.status === "Returned") continue;
      grossRevenue += Number(o.total_amount || 0);

      for (const item of o.order_items || []) {
        const line = Number(item.line_total || 0);
        if (item.product_type === "clothing") clothingRevenue += line;
        else shoesRevenue += line;
        deptRevenue[item.department] = (deptRevenue[item.department] || 0) + line;

        const key = `${item.product_name}__${item.product_type}`;
        const prev = productStats.get(key) || {
          name: item.product_name,
          type: item.product_type,
          units: 0,
          revenue: 0,
        };
        prev.units += Number(item.quantity || 0);
        prev.revenue += line;
        productStats.set(key, prev);
      }
    }

    const topProducts = Array.from(productStats.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    const avgOrderValue =
      totalOrders > 0 ? Math.round(grossRevenue / Math.max(totalOrders - (statusBreakdown.Cancelled || 0) - (statusBreakdown.Returned || 0), 1)) : 0;

    return NextResponse.json({
      days,
      summary: {
        grossRevenue: Math.round(grossRevenue),
        totalOrders,
        avgOrderValue,
        clothingRevenue: Math.round(clothingRevenue),
        shoesRevenue: Math.round(shoesRevenue),
      },
      deptRevenue: [
        { name: "Men", value: Math.round(deptRevenue.men || 0) },
        { name: "Women", value: Math.round(deptRevenue.women || 0) },
        { name: "Kids", value: Math.round(deptRevenue.kids || 0) },
      ],
      typeRevenue: [
        { name: "Clothing", value: Math.round(clothingRevenue) },
        { name: "Shoes", value: Math.round(shoesRevenue) },
      ],
      paymentBreakdown,
      statusBreakdown,
      topProducts,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to build reports." }, { status: 500 });
  }
}
