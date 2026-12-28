"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, PackageSearch, Truck } from "lucide-react";
import type { Order } from "@/lib/types";
import { useStore } from "@/components/providers/StoreProviders";
import {
  ACTIVE_ORDER_FLOW,
  formatCurrency,
  formatDate,
  ORDER_STATUS_STYLES,
} from "@/lib/utils";

function TrackOrderInner() {
  const sp = useSearchParams();
  const { settings } = useStore();
  const [orderNumber, setOrderNumber] = useState(sp.get("order") || "");
  const [contact, setContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [order, setOrder] = useState<Order | null>(null);

  async function handleTrack(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setOrder(null);
    setLoading(true);
    try {
      const res = await fetch("/api/orders/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order_number: orderNumber, contact }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Order not found");
      setOrder(data.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not track order.");
    } finally {
      setLoading(false);
    }
  }

  const currentFlowIdx = order ? ACTIVE_ORDER_FLOW.indexOf(order.status) : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
      <div className="text-center mb-10">
        <PackageSearch className="w-10 h-10 text-[#9a7b4f] mx-auto mb-3" strokeWidth={1.3} />
        <h1 className="font-serif text-4xl font-medium mb-2">Live Order Tracking</h1>
        <p className="text-sm text-[#6b6863]">
          Enter your order number and the email or phone number used at checkout.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="bg-white border border-[#e5e2dc] p-6 grid grid-cols-1 sm:grid-cols-12 gap-4 mb-10"
      >
        <div className="sm:col-span-5">
          <label className="field-label">Order Number</label>
          <input
            type="text"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
            placeholder="WNF-20261228-001001"
            className="field-input font-mono text-xs"
          />
        </div>
        <div className="sm:col-span-5">
          <label className="field-label">Email or Phone</label>
          <input
            type="text"
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="email@example.com or 03XX-XXXXXXX"
            className="field-input text-xs"
          />
        </div>
        <div className="sm:col-span-2 flex items-end">
          <button type="submit" disabled={loading} className="btn-primary w-full py-2.5">
            {loading ? "..." : "Track"}
          </button>
        </div>
      </form>

      {error && (
        <div className="border border-rose-200 bg-rose-50 text-rose-800 p-4 text-sm text-center mb-8">
          {error}
        </div>
      )}

      {order && (
        <div className="bg-white border border-[#e5e2dc] p-6 sm:p-8 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#e5e2dc] pb-5">
            <div>
              <p className="text-[11px] uppercase tracking-[0.16em] text-[#6b6863]">Order</p>
              <p className="font-mono text-xl font-semibold">{order.order_number}</p>
            </div>
            <span
              className={`px-3 py-1 text-xs font-semibold uppercase tracking-[0.12em] border ${ORDER_STATUS_STYLES[order.status]}`}
            >
              {order.status}
            </span>
          </div>

          {/* Progress Steps */}
          {currentFlowIdx >= 0 && (
            <div className="grid grid-cols-5 gap-2">
              {ACTIVE_ORDER_FLOW.map((step, idx) => {
                const done = idx <= currentFlowIdx;
                return (
                  <div key={step} className="text-center">
                    <div
                      className={`w-8 h-8 rounded-full mx-auto flex items-center justify-center border text-xs mb-2 ${
                        done
                          ? "bg-[#111110] text-white border-[#111110]"
                          : "bg-white text-[#9c9890] border-[#e5e2dc]"
                      }`}
                    >
                      {done ? <Check className="w-4 h-4" /> : idx + 1}
                    </div>
                    <p
                      className={`text-[10px] sm:text-[11px] uppercase tracking-[0.1em] ${
                        done ? "text-[#111110] font-semibold" : "text-[#9c9890]"
                      }`}
                    >
                      {step}
                    </p>
                  </div>
                );
              })}
            </div>
          )}

          {(order.courier_name || order.tracking_number) && (
            <div className="bg-[#f2efe9] border border-[#e5e2dc] p-4 flex items-center gap-3 text-sm">
              <Truck className="w-5 h-5 text-[#9a7b4f] shrink-0" />
              <div>
                <p className="font-semibold">Courier Shipment Details</p>
                <p className="text-xs text-[#6b6863]">
                  {order.courier_name || "Courier"} &middot; Tracking #:{" "}
                  <strong className="font-mono text-[#111110]">{order.tracking_number || "Pending"}</strong>
                </p>
              </div>
            </div>
          )}

          {/* Status History Timeline */}
          <div>
            <h2 className="field-label mb-4">Status Timeline</h2>
            <div className="space-y-4 border-l border-[#e5e2dc] pl-5">
              {(order.order_status_history || []).map((ev) => (
                <div key={ev.id} className="relative">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#9a7b4f] absolute -left-[25px] top-1.5" />
                  <p className="text-sm font-semibold">{ev.to_status}</p>
                  {ev.note && <p className="text-xs text-[#6b6863]">{ev.note}</p>}
                  <p className="text-[11px] text-[#9c9890] mt-0.5">{formatDate(ev.created_at)}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Items */}
          <div className="border-t border-[#e5e2dc] pt-6">
            <h2 className="field-label mb-3">Items</h2>
            <div className="space-y-2.5">
              {(order.order_items || []).map((item) => (
                <div key={item.id} className="flex justify-between text-sm">
                  <span>
                    {item.product_name}{" "}
                    <span className="text-xs text-[#6b6863]">
                      ({item.size} / {item.color} &times; {item.quantity})
                    </span>
                  </span>
                  <span className="font-medium">
                    {formatCurrency(item.line_total, settings.currency_symbol)}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex justify-between font-semibold text-base border-t border-[#e5e2dc] mt-4 pt-3">
              <span>Total</span>
              <span>{formatCurrency(order.total_amount, settings.currency_symbol)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TrackOrderPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-sm text-[#6b6863]">Loading tracker...</div>}>
      <TrackOrderInner />
    </Suspense>
  );
}
