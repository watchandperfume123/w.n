"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Package } from "lucide-react";
import type { Order } from "@/lib/types";
import { useStore } from "@/components/providers/StoreProviders";
import { formatCurrency, formatShortDate, ORDER_STATUS_STYLES } from "@/lib/utils";

export default function CustomerOrdersPage() {
  const { settings } = useStore();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/orders")
      .then((r) => (r.ok ? r.json() : { orders: [] }))
      .then((d) => setOrders(d.orders || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex items-center justify-between border-b border-[#e5e2dc] pb-5 mb-8">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-1">My Account</p>
          <h1 className="font-serif text-4xl font-medium">Order History</h1>
        </div>
        <Link href="/account" className="btn-ghost">
          Back to Account
        </Link>
      </div>

      {loading ? (
        <p className="text-sm text-[#6b6863]">Loading your orders...</p>
      ) : orders.length === 0 ? (
        <div className="bg-white border border-[#e5e2dc] py-16 text-center">
          <Package className="w-10 h-10 text-[#c9a875] mx-auto mb-3" strokeWidth={1.2} />
          <p className="text-sm text-[#6b6863] mb-6">You have not placed any orders yet.</p>
          <Link href="/shop" className="btn-primary">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((o) => (
            <Link
              key={o.id}
              href={`/account/orders/${encodeURIComponent(o.order_number)}`}
              className="block bg-white border border-[#e5e2dc] hover:border-[#111110] p-5 transition"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-mono font-semibold text-sm">{o.order_number}</p>
                  <p className="text-xs text-[#6b6863] mt-0.5">
                    {formatShortDate(o.created_at)} &middot; {(o.order_items || []).length} item(s)
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <span className={`px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.1em] border ${ORDER_STATUS_STYLES[o.status]}`}>
                    {o.status}
                  </span>
                  <span className="font-semibold text-sm">
                    {formatCurrency(o.total_amount, settings.currency_symbol)}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
