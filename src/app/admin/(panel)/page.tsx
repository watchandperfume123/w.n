"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Clock,
  Footprints,
  Shirt,
  ShoppingBag,
  Users,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useStore } from "@/components/providers/StoreProviders";
import { formatCurrency, formatShortDate, ORDER_STATUS_STYLES } from "@/lib/utils";
import type { OrderStatus } from "@/lib/types";

interface OverviewData {
  kpis: {
    totalSales: number;
    deliveredRevenue: number;
    totalOrders: number;
    pendingOrders: number;
    deliveredOrders: number;
    totalCustomers: number;
    clothingProducts: number;
    shoesProducts: number;
    lowStockCount: number;
  };
  statusCounts: Record<string, number>;
  salesSeries: { date: string; sales: number; orders: number }[];
  recentOrders: {
    id: string;
    order_number: string;
    customer_name: string;
    status: OrderStatus;
    total_amount: number;
    created_at: string;
  }[];
  lowStockItems: {
    variant_id: string;
    sku: string;
    product_name: string;
    product_type: string;
    size: string;
    color: string;
    available_quantity: number;
  }[];
}

export default function AdminOverviewPage() {
  const { settings } = useStore();
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/overview")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return <p className="text-sm text-[#6b6863] p-8">Loading live business overview...</p>;
  }
  if (!data) {
    return <p className="text-sm text-rose-700 p-8">Could not load overview metrics.</p>;
  }

  const statCards = [
    {
      label: "Total Sales",
      value: formatCurrency(data.kpis.totalSales, settings.currency_symbol),
      icon: Banknote,
    },
    { label: "Total Orders", value: data.kpis.totalOrders, icon: ShoppingBag },
    { label: "Pending Orders", value: data.kpis.pendingOrders, icon: Clock },
    { label: "Delivered Orders", value: data.kpis.deliveredOrders, icon: CheckCircle2 },
    { label: "Total Customers", value: data.kpis.totalCustomers, icon: Users },
    { label: "Clothing Products", value: data.kpis.clothingProducts, icon: Shirt },
    { label: "Shoes Products", value: data.kpis.shoesProducts, icon: Footprints },
    { label: "Low Stock Alerts", value: data.kpis.lowStockCount, icon: AlertTriangle },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-1">
            Business Operations
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium">Overview</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/clothing" className="btn-secondary py-2 px-4">
            Manage Clothing
          </Link>
          <Link href="/admin/shoes" className="btn-secondary py-2 px-4">
            Manage Shoes
          </Link>
          <Link href="/admin/orders" className="btn-primary py-2 px-4">
            View Orders
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-white border border-[#e5e2dc] p-5">
              <div className="flex items-center justify-between mb-3">
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#6b6863]">
                  {card.label}
                </p>
                <Icon className="w-4 h-4 text-[#9a7b4f]" strokeWidth={1.6} />
              </div>
              <p className="text-2xl font-semibold text-[#111110]">{card.value}</p>
            </div>
          );
        })}
      </div>

      {/* Revenue Chart + Status Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white border border-[#e5e2dc] p-6">
          <h2 className="text-xs uppercase tracking-[0.16em] font-semibold mb-4">
            Recent Sales Trend (Last 14 Active Days)
          </h2>
          {data.salesSeries.length === 0 ? (
            <p className="text-sm text-[#6b6863] py-16 text-center">
              Sales chart will populate automatically as real orders come in.
            </p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.salesSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ece8e0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="sales"
                    stroke="#9a7b4f"
                    fill="#9a7b4f"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-4 bg-white border border-[#e5e2dc] p-6">
          <h2 className="text-xs uppercase tracking-[0.16em] font-semibold mb-4">
            Orders by Status
          </h2>
          <div className="space-y-3">
            {Object.entries(data.statusCounts).map(([status, count]) => (
              <div key={status} className="flex items-center justify-between text-sm">
                <span
                  className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] border ${
                    ORDER_STATUS_STYLES[status as OrderStatus] || "border-stone-200"
                  }`}
                >
                  {status}
                </span>
                <span className="font-semibold">{count}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Orders + Low Stock */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#e5e2dc] p-6 overflow-x-auto">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs uppercase tracking-[0.16em] font-semibold">Recent Orders</h2>
            <Link href="/admin/orders" className="text-xs underline">
              View All
            </Link>
          </div>
          {data.recentOrders.length === 0 ? (
            <p className="text-sm text-[#6b6863] py-8 text-center">No orders yet.</p>
          ) : (
            <table className="w-full text-xs">
              <thead className="text-[10px] uppercase tracking-[0.12em] text-[#6b6863] text-left">
                <tr>
                  <th className="py-2">Order #</th>
                  <th className="py-2">Customer</th>
                  <th className="py-2">Status</th>
                  <th className="py-2">Date</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e2dc]">
                {data.recentOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-[#faf9f6]">
                    <td className="py-2.5 font-mono font-semibold">
                      <Link href={`/admin/orders/${o.id}`} className="hover:underline">
                        {o.order_number}
                      </Link>
                    </td>
                    <td className="py-2.5">{o.customer_name}</td>
                    <td className="py-2.5">
                      <span
                        className={`px-2 py-0.5 text-[9px] uppercase font-semibold border ${ORDER_STATUS_STYLES[o.status]}`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="py-2.5 text-[#6b6863]">{formatShortDate(o.created_at)}</td>
                    <td className="py-2.5 text-right font-semibold">
                      {formatCurrency(o.total_amount, settings.currency_symbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <div className="lg:col-span-5 bg-white border border-[#e5e2dc] p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xs uppercase tracking-[0.16em] font-semibold">Low Stock Alerts</h2>
            <Link href="/admin/inventory" className="text-xs underline">
              Inventory
            </Link>
          </div>
          {data.lowStockItems.length === 0 ? (
            <p className="text-sm text-[#6b6863] py-8 text-center">
              All variants are above low stock thresholds.
            </p>
          ) : (
            <div className="space-y-3">
              {data.lowStockItems.map((item) => (
                <div
                  key={item.variant_id}
                  className="flex items-center justify-between text-xs border-b border-[#f2efe9] pb-2"
                >
                  <div>
                    <p className="font-medium">{item.product_name}</p>
                    <p className="text-[#6b6863]">
                      {item.size} / {item.color} &middot;{" "}
                      <span className="font-mono">{item.sku}</span>
                    </p>
                  </div>
                  <span className="font-semibold text-rose-700">
                    {item.available_quantity} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
