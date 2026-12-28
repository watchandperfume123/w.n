"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Eye, Search } from "lucide-react";
import type { Order, OrderStatus } from "@/lib/types";
import { useStore } from "@/components/providers/StoreProviders";
import {
  formatCurrency,
  formatShortDate,
  ORDER_STATUS_STYLES,
  ORDER_STATUSES,
  PAYMENT_METHOD_LABELS,
} from "@/lib/utils";

export default function AdminOrdersPage() {
  const { settings, notify } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const loadOrders = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set("q", search.trim());
    if (statusFilter !== "all") params.set("status", statusFilter);
    if (fromDate) params.set("from", fromDate);
    if (toDate) params.set("to", toDate);

    const res = await fetch(`/api/admin/orders?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders || []);
    }
    setLoading(false);
  }, [search, statusFilter, fromDate, toDate]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  async function quickStatus(orderId: string, nextStatus: OrderStatus) {
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus, note: `Status updated to ${nextStatus}` }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Could not update order status.", "error");
      return;
    }
    notify(`Order moved to ${nextStatus}`);
    await loadOrders();
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-1">
          Fulfillment &amp; Returns
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium">Order Management</h1>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#e5e2dc] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#6b6863] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Order #, customer, email, phone..."
            className="field-input pl-8 py-2 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="field-input py-2 text-xs"
        >
          <option value="all">All Statuses</option>
          {ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="field-input py-2 text-xs"
          aria-label="From date"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="field-input py-2 text-xs"
          aria-label="To date"
        />
      </div>

      <div className="bg-white border border-[#e5e2dc] overflow-x-auto">
        {loading ? (
          <p className="p-10 text-center text-sm text-[#6b6863]">Loading orders...</p>
        ) : orders.length === 0 ? (
          <p className="p-12 text-center text-sm text-[#6b6863]">No orders match your filters.</p>
        ) : (
          <table className="w-full text-xs">
            <thead className="bg-[#f2efe9] text-[10px] uppercase tracking-[0.14em] text-[#6b6863] text-left">
              <tr>
                <th className="py-3 px-4">Order #</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Items</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Total</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e2dc]">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-[#faf9f6]">
                  <td className="py-3 px-4 font-mono font-semibold">
                    <Link href={`/admin/orders/${o.id}`} className="hover:underline">
                      {o.order_number}
                    </Link>
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium">{o.customer_name}</p>
                    <p className="text-[#6b6863]">{o.customer_phone}</p>
                  </td>
                  <td className="py-3 px-4">{(o.order_items || []).length} line(s)</td>
                  <td className="py-3 px-4">
                    <p>{PAYMENT_METHOD_LABELS[o.payment_method]}</p>
                    <p className="text-[10px] text-[#6b6863] capitalize">
                      {o.payment_status.replace("_", " ")}
                    </p>
                  </td>
                  <td className="py-3 px-4 font-semibold">
                    {formatCurrency(o.total_amount, settings.currency_symbol)}
                  </td>
                  <td className="py-3 px-4">
                    <span className={`px-2 py-0.5 text-[10px] uppercase font-semibold border ${ORDER_STATUS_STYLES[o.status]}`}>
                      {o.status}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-[#6b6863] whitespace-nowrap">
                    {formatShortDate(o.created_at)}
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                    {o.status === "New" && (
                      <button
                        type="button"
                        onClick={() => quickStatus(o.id, "Confirmed")}
                        className="bg-[#111110] text-white px-2.5 py-1 text-[10px] uppercase tracking-[0.1em] hover:bg-[#2a2927] cursor-pointer"
                      >
                        Confirm
                      </button>
                    )}
                    <Link
                      href={`/admin/orders/${o.id}`}
                      className="inline-flex items-center gap-1 border border-[#e5e2dc] bg-white px-2.5 py-1 hover:border-[#111110]"
                    >
                      <Eye className="w-3 h-3" /> Open
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
