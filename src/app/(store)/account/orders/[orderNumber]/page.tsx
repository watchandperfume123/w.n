"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Truck } from "lucide-react";
import type { Order } from "@/lib/types";
import { useStore } from "@/components/providers/StoreProviders";
import {
  formatCurrency,
  formatDate,
  ORDER_STATUS_STYLES,
  PAYMENT_METHOD_LABELS,
} from "@/lib/utils";

export default function CustomerOrderDetailPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = use(params);
  const { settings, notify } = useStore();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch(`/api/orders/${encodeURIComponent(orderNumber)}`);
    if (res.ok) {
      const data = await res.json();
      setOrder(data.order);
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderNumber]);

  async function handleCancel() {
    if (!order || !confirm("Are you sure you want to cancel this order?")) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(order.order_number)}/cancel`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      notify("Order cancelled.");
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not cancel order.", "error");
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return <div className="max-w-4xl mx-auto p-16 text-center text-sm text-[#6b6863]">Loading order...</div>;
  }
  if (!order) {
    return <div className="max-w-4xl mx-auto p-16 text-center text-sm">Order not found.</div>;
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <Link href="/account/orders" className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[#6b6863] hover:text-[#111110]">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Orders
      </Link>

      <div className="bg-white border border-[#e5e2dc] p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e5e2dc] pb-4">
          <div>
            <p className="font-mono text-xl font-semibold">{order.order_number}</p>
            <p className="text-xs text-[#6b6863]">{formatDate(order.created_at)}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className={`px-3 py-1 text-xs font-semibold uppercase tracking-[0.1em] border ${ORDER_STATUS_STYLES[order.status]}`}>
              {order.status}
            </span>
            {order.status === "New" && (
              <button type="button" onClick={handleCancel} disabled={cancelling} className="btn-ghost text-rose-700 border-rose-200 py-1.5 px-3">
                {cancelling ? "Cancelling..." : "Cancel Order"}
              </button>
            )}
          </div>
        </div>

        {(order.courier_name || order.tracking_number) && (
          <div className="bg-[#f2efe9] p-4 flex items-center gap-3 text-sm">
            <Truck className="w-4 h-4 text-[#9a7b4f]" />
            <span>
              {order.courier_name} &middot; Tracking #: <strong className="font-mono">{order.tracking_number}</strong>
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
          <div>
            <p className="field-label">Shipping Address</p>
            <p className="font-medium">{order.shipping_address_snapshot.recipient_name}</p>
            <p className="text-[#6b6863]">{order.shipping_address_snapshot.street_line1}</p>
            <p className="text-[#6b6863]">
              {order.shipping_address_snapshot.city}, {order.shipping_address_snapshot.province}
            </p>
            <p className="text-[#6b6863]">{order.shipping_address_snapshot.phone}</p>
          </div>
          <div>
            <p className="field-label">Payment</p>
            <p>{PAYMENT_METHOD_LABELS[order.payment_method]}</p>
            <p className="text-xs text-[#6b6863] capitalize">Status: {order.payment_status.replace("_", " ")}</p>
          </div>
        </div>

        <div className="border-t border-[#e5e2dc] pt-4 space-y-3">
          <p className="field-label">Ordered Items</p>
          {(order.order_items || []).map((item) => (
            <div key={item.id} className="flex justify-between text-sm">
              <div>
                <p className="font-medium">{item.product_name}</p>
                <p className="text-xs text-[#6b6863]">
                  Size: {item.size} &middot; Color: {item.color} &middot; Qty: {item.quantity} &middot; SKU: {item.sku}
                </p>
              </div>
              <span className="font-semibold">{formatCurrency(item.line_total, settings.currency_symbol)}</span>
            </div>
          ))}
          <div className="flex justify-between font-semibold text-base border-t border-[#e5e2dc] pt-3">
            <span>Total</span>
            <span>{formatCurrency(order.total_amount, settings.currency_symbol)}</span>
          </div>
        </div>

        <div className="border-t border-[#e5e2dc] pt-4">
          <p className="field-label mb-3">Live Status Timeline</p>
          <div className="space-y-3 border-l border-[#e5e2dc] pl-5">
            {(order.order_status_history || []).map((h) => (
              <div key={h.id} className="relative text-sm">
                <span className="w-2 h-2 rounded-full bg-[#9a7b4f] absolute -left-[24px] top-1.5" />
                <p className="font-medium">{h.to_status}</p>
                {h.note && <p className="text-xs text-[#6b6863]">{h.note}</p>}
                <p className="text-[11px] text-[#9c9890]">{formatDate(h.created_at)}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
