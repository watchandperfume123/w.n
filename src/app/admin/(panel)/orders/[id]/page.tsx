"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Printer } from "lucide-react";
import type { Order, OrderStatus } from "@/lib/types";
import { useStore } from "@/components/providers/StoreProviders";
import {
  formatCurrency,
  formatDate,
  ORDER_STATUS_STYLES,
  ORDER_STATUSES,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_STYLES,
} from "@/lib/utils";

export default function AdminOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { settings, notify } = useStore();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  const [nextStatus, setNextStatus] = useState<OrderStatus>("New");
  const [note, setNote] = useState("");
  const [courierName, setCourierName] = useState("");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(id)}`);
    if (res.ok) {
      const data = await res.json();
      setOrder(data.order);
      setNextStatus(data.order.status);
      setCourierName(data.order.courier_name || "");
      setTrackingNumber(data.order.tracking_number || "");
      setAdminNotes(data.order.admin_notes || "");
    }
    setLoading(false);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleUpdate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: nextStatus,
          note: note.trim() || undefined,
          courier_name: courierName.trim() || null,
          tracking_number: trackingNumber.trim() || null,
          admin_notes: adminNotes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Update failed");
      notify(`Order updated to ${nextStatus}`);
      setNote("");
      await load();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not update order.", "error");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="p-10 text-sm text-[#6b6863]">Loading order details...</p>;
  if (!order) return <p className="p-10 text-sm text-rose-700">Order not found.</p>;

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <Link href="/admin/orders" className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.14em] text-[#6b6863] hover:text-[#111110]">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Orders
        </Link>
        <button type="button" onClick={() => window.print()} className="btn-ghost py-2">
          <Printer className="w-4 h-4" /> Print Invoice / Packing Slip
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Invoice / Main Detail */}
        <div className="lg:col-span-8 bg-white border border-[#e5e2dc] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e5e2dc] pb-5">
            <div>
              <p className="text-[11px] uppercase tracking-[0.18em] text-[#9a7b4f]">{settings.store_name}</p>
              <h1 className="font-mono text-2xl font-semibold mt-0.5">{order.order_number}</h1>
              <p className="text-xs text-[#6b6863] mt-1">Placed {formatDate(order.created_at)}</p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <span className={`px-3 py-1 text-xs font-semibold uppercase tracking-[0.1em] border ${ORDER_STATUS_STYLES[order.status]}`}>
                {order.status}
              </span>
              <span className={`px-2 py-0.5 text-[10px] uppercase border ${PAYMENT_STATUS_STYLES[order.payment_status]}`}>
                Payment: {order.payment_status.replace("_", " ")}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
            <div>
              <p className="field-label">Customer</p>
              <p className="font-semibold">{order.customer_name}</p>
              <p className="text-[#6b6863]">{order.customer_email}</p>
              <p className="text-[#6b6863]">{order.customer_phone}</p>
            </div>
            <div>
              <p className="field-label">Delivery Address</p>
              <p className="font-medium">{order.shipping_address_snapshot.recipient_name}</p>
              <p className="text-[#6b6863]">{order.shipping_address_snapshot.street_line1}</p>
              {order.shipping_address_snapshot.street_line2 && (
                <p className="text-[#6b6863]">{order.shipping_address_snapshot.street_line2}</p>
              )}
              <p className="text-[#6b6863]">
                {order.shipping_address_snapshot.city}, {order.shipping_address_snapshot.province}{" "}
                {order.shipping_address_snapshot.postal_code || ""}
              </p>
              <p className="text-[#6b6863]">{order.shipping_address_snapshot.phone}</p>
            </div>
          </div>

          {/* Items Table */}
          <div className="overflow-x-auto border-t border-[#e5e2dc] pt-5">
            <table className="w-full text-xs">
              <thead className="bg-[#f2efe9] text-[10px] uppercase tracking-[0.12em] text-[#6b6863] text-left">
                <tr>
                  <th className="py-2.5 px-3">Product</th>
                  <th className="py-2.5 px-3">SKU</th>
                  <th className="py-2.5 px-3">Size / Color</th>
                  <th className="py-2.5 px-3 text-right">Qty</th>
                  <th className="py-2.5 px-3 text-right">Unit</th>
                  <th className="py-2.5 px-3 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e2dc]">
                {(order.order_items || []).map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 px-3 font-medium">
                      {item.product_name}
                      <span className="block text-[10px] uppercase text-[#6b6863]">
                        {item.department} &middot; {item.product_type}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono">{item.sku}</td>
                    <td className="py-3 px-3">
                      {item.size} / {item.color}
                    </td>
                    <td className="py-3 px-3 text-right">{item.quantity}</td>
                    <td className="py-3 px-3 text-right">
                      {formatCurrency(item.unit_price, settings.currency_symbol)}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold">
                      {formatCurrency(item.line_total, settings.currency_symbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-1.5 text-sm max-w-xs ml-auto pt-3">
            <div className="flex justify-between"><span className="text-[#6b6863]">Subtotal</span><span>{formatCurrency(order.subtotal, settings.currency_symbol)}</span></div>
            {order.discount_amount > 0 && (
              <div className="flex justify-between text-emerald-700"><span>Discount ({order.coupon_code})</span><span>-{formatCurrency(order.discount_amount, settings.currency_symbol)}</span></div>
            )}
            <div className="flex justify-between"><span className="text-[#6b6863]">Shipping</span><span>{formatCurrency(order.shipping_fee, settings.currency_symbol)}</span></div>
            {order.tax_amount > 0 && (
              <div className="flex justify-between"><span className="text-[#6b6863]">Tax</span><span>{formatCurrency(order.tax_amount, settings.currency_symbol)}</span></div>
            )}
            <div className="flex justify-between font-semibold text-base border-t border-[#e5e2dc] pt-2">
              <span>Total</span>
              <span>{formatCurrency(order.total_amount, settings.currency_symbol)}</span>
            </div>
            <p className="text-xs text-[#6b6863] pt-1">
              Method: {PAYMENT_METHOD_LABELS[order.payment_method]} &middot; Inventory deducted:{" "}
              <strong>{order.inventory_deducted ? "Yes" : "Reserved only"}</strong>
            </p>
          </div>

          {order.customer_notes && (
            <div className="bg-[#f2efe9] p-4 text-xs">
              <p className="field-label mb-1">Customer Note</p>
              <p>{order.customer_notes}</p>
            </div>
          )}
        </div>

        {/* Status Transition & History */}
        <div className="no-print lg:col-span-4 space-y-6">
          <form onSubmit={handleUpdate} className="bg-white border border-[#e5e2dc] p-6 space-y-4">
            <h2 className="text-xs uppercase tracking-[0.16em] font-semibold">
              Manage Status &amp; Dispatch
            </h2>
            <div>
              <label className="field-label">Order Status</label>
              <select
                value={nextStatus}
                onChange={(e) => setNextStatus(e.target.value as OrderStatus)}
                className="field-input"
              >
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[#6b6863] mt-1">
                Confirming validates and deducts real stock atomically. Cancelling/Returning restores stock.
              </p>
            </div>
            <div>
              <label className="field-label">Courier Name</label>
              <input
                type="text"
                value={courierName}
                onChange={(e) => setCourierName(e.target.value)}
                placeholder="e.g. TCS, Leopards, PostEx"
                className="field-input text-xs"
              />
            </div>
            <div>
              <label className="field-label">Tracking Number</label>
              <input
                type="text"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                className="field-input text-xs font-mono"
              />
            </div>
            <div>
              <label className="field-label">Customer-Visible Note</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Shown on live tracking page"
                className="field-input text-xs"
              />
            </div>
            <div>
              <label className="field-label">Internal Admin Notes</label>
              <textarea
                rows={2}
                value={adminNotes}
                onChange={(e) => setAdminNotes(e.target.value)}
                className="field-input text-xs"
              />
            </div>
            <button type="submit" disabled={saving} className="btn-primary w-full">
              {saving ? "Updating..." : "Save Order Update"}
            </button>
          </form>

          <div className="bg-white border border-[#e5e2dc] p-6">
            <h2 className="text-xs uppercase tracking-[0.16em] font-semibold mb-4">
              Status History
            </h2>
            <div className="space-y-3 border-l border-[#e5e2dc] pl-4 text-xs">
              {(order.order_status_history || []).map((ev) => (
                <div key={ev.id} className="relative">
                  <span className="w-2 h-2 rounded-full bg-[#9a7b4f] absolute -left-[20.5px] top-1" />
                  <p className="font-semibold">{ev.to_status}</p>
                  {ev.note && <p className="text-[#6b6863]">{ev.note}</p>}
                  <p className="text-[10px] text-[#9c9890]">{formatDate(ev.created_at)}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
