import { NextResponse } from "next/server";
import { AuthError, requireAdmin } from "@/lib/auth";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export async function GET() {
  try {
    await requireAdmin();
    const db = createAdminSupabaseClient();

    const [
      { data: orders },
      { count: customersCount },
      { count: clothingCount },
      { count: shoesCount },
      { data: inventoryRows },
    ] = await Promise.all([
      db
        .from("orders")
        .select("id, order_number, status, payment_status, total_amount, customer_name, customer_email, created_at")
        .order("created_at", { ascending: false }),
      db.from("customer_profiles").select("*", { count: "exact", head: true }),
      db
        .from("products")
        .select("*", { count: "exact", head: true })
        .eq("product_type", "clothing"),
      db
        .from("products")
        .select("*", { count: "exact", head: true })
        .eq("product_type", "shoes"),
      db
        .from("inventory")
        .select(`
          stock_quantity, reserved_quantity, low_stock_threshold,
          product_variants!inner (
            id, sku, size, color,
            products!inner ( id, name, product_type, department )
          )
        `),
    ]);

    const orderList = orders || [];
    const activeSalesStatuses = new Set(["Confirmed", "Processing", "Shipped", "Delivered"]);

    let totalSales = 0;
    let deliveredRevenue = 0;
    let pendingOrders = 0;
    let deliveredOrders = 0;
    const statusCounts: Record<string, number> = {
      New: 0,
      Confirmed: 0,
      Processing: 0,
      Shipped: 0,
      Delivered: 0,
      Cancelled: 0,
      Returned: 0,
    };

    const dailyMap = new Map<string, { date: string; sales: number; orders: number }>();

    for (const o of orderList) {
      statusCounts[o.status] = (statusCounts[o.status] || 0) + 1;
      if (o.status === "New" || o.status === "Confirmed" || o.status === "Processing") {
        pendingOrders += 1;
      }
      if (o.status === "Delivered") {
        deliveredOrders += 1;
        deliveredRevenue += Number(o.total_amount || 0);
      }
      if (activeSalesStatuses.has(o.status)) {
        totalSales += Number(o.total_amount || 0);
      }

      const dayKey = new Date(o.created_at).toISOString().slice(0, 10);
      const entry = dailyMap.get(dayKey) || { date: dayKey, sales: 0, orders: 0 };
      entry.orders += 1;
      if (o.status !== "Cancelled" && o.status !== "Returned") {
        entry.sales += Number(o.total_amount || 0);
      }
      dailyMap.set(dayKey, entry);
    }

    const salesSeries = Array.from(dailyMap.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-14);

    const lowStockItems = (inventoryRows || [])
      .filter((row) => {
        const available = Number(row.stock_quantity) - Number(row.reserved_quantity);
        return available <= Number(row.low_stock_threshold ?? 5);
      })
      .slice(0, 12)
      .map((row) => {
        const v = Array.isArray(row.product_variants)
          ? row.product_variants[0]
          : row.product_variants;
        const p = Array.isArray(v?.products) ? v.products[0] : v?.products;
        return {
          variant_id: v?.id,
          sku: v?.sku,
          product_name: p?.name,
          product_type: p?.product_type,
          department: p?.department,
          size: v?.size,
          color: v?.color,
          stock_quantity: row.stock_quantity,
          available_quantity: Math.max(Number(row.stock_quantity) - Number(row.reserved_quantity), 0),
          low_stock_threshold: row.low_stock_threshold,
        };
      });

    return NextResponse.json({
      kpis: {
        totalSales: Math.round(totalSales),
        deliveredRevenue: Math.round(deliveredRevenue),
        totalOrders: orderList.length,
        pendingOrders,
        deliveredOrders,
        totalCustomers: customersCount || 0,
        clothingProducts: clothingCount || 0,
        shoesProducts: shoesCount || 0,
        lowStockCount: lowStockItems.length,
      },
      statusCounts,
      salesSeries,
      recentOrders: orderList.slice(0, 8),
      lowStockItems,
    });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load business overview." }, { status: 500 });
  }
}
