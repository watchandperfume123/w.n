"use client";

import { use, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, AlertCircle, PackageSearch } from "lucide-react";
import type { Order } from "@/lib/types";
import { useStore } from "@/components/providers/StoreProviders";
import { formatCurrency, formatDate, PAYMENT_METHOD_LABELS } from "@/lib/utils";

export default function OrderConfirmationPage({
  params,
}: {
  params: Promise<{ orderNumber: string }>;
}) {
  const { orderNumber } = use(params);
  const searchParams = useSearchParams();
  const { settings } = useStore();
  const email = searchParams.get("email") || "";
  const paymentNotice = searchParams.get("payment_notice");

  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const qs = email ? `?contact=${encodeURIComponent(email)}` : "";
    fetch(`/api/orders/${encodeURIComponent(orderNumber)}${qs}`)
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not load order confirmation");
        setOrder(data.order);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load order"))
      .finally(() => setLoading(false));
  }, [orderNumber, email]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center text-sm text-[#6b6863]">
        Verifying your order from the database...
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center">
        <AlertCircle className="w-10 h-10 text-rose-700 mx-auto mb-3" />
        <h1 className="font-serif text-3xl mb-2">Order Verification Required</h1>
        <p className="text-sm text-[#6b6863] mb-6">{error}</p>
        <Link href={`/track-order?order=${encodeURIComponent(orderNumber)}`} className="btn-primary">
          Track Order Manually
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
      <div className="bg-white border border-[#e5e2dc] p-8 sm:p-10 text-center mb-8">
        <CheckCircle2 className="w-12 h-12 text-emerald-700 mx-auto mb-4" strokeWidth={1.4} />
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-1">
          Order Saved to Database
        </p>
        <h1 className="font-serif text-4xl font-medium mb-3">Thank You, {order.customer_name}</h1>
        <p className="text-sm text-[#6b6863]">
          Your order number is{" "}
          <strong className="font-mono text-[#111110]">{order.order_number}</strong>
        </p>
        <p className="text-xs text-[#6b6863] mt-1">Placed on {formatDate(order.created_at)}</p>

        {paymentNotice && (
          <div className="mt-6 border border-amber-300 bg-amber-50 text-amber-900 p-4 text-xs text-left">
            <strong>Online Payment Notice:</strong> {paymentNotice}
          </div>
        )}
      </div>

      <div className="bg-white border border-[#e5e2dc] p-6 sm:p-8 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm border-b border-[#e5e2dc] pb-6">
          <div>
            <p className="field-label">Delivery Address</p>
            <p className="font-medium">{order.shipping_address_snapshot.recipient_name}</p>
            <p className="text-[#6b6863]">{order.shipping_address_snapshot.street_line1}</p>
            {order.shipping_address_snapshot.street_line2 && (
              <p className="text-[#6b6863]">{order.shipping_address_snapshot.street_line2}</p>
            )}
            <p className="text-[#6b6863]">
              {order.shipping_address_snapshot.city}, {order.shipping_address_snapshot.province}
            </p>
            <p className="text-[#6b6863]">{order.shipping_address_snapshot.phone}</p>
          </div>
          <div>
            <p className="field-label">Order Status &amp; Payment</p>
            <p><strong>Status:</strong> {order.status}</p>
            <p><strong>Payment:</strong> {PAYMENT_METHOD_LABELS[order.payment_method]}</p>
            <p><strong>Payment Status:</strong> {order.payment_status.replace("_", " ")}</p>
          </div>
        </div>

        <div className="space-y-3">
          <p className="field-label">Items Ordered</p>
          {(order.order_items || []).map((item) => (
            <div key={item.id} className="flex justify-between text-sm py-2 border-b border-[#f2efe9]">
              <div>
                <p className="font-medium">{item.product_name}</p>
                <p className="text-xs text-[#6b6863]">
                  {item.size} / {item.color} &times; {item.quantity} &middot; SKU: {item.sku}
                </p>
              </div>
              <span className="font-semibold">
                {formatCurrency(item.line_total, settings.currency_symbol)}
              </span>
            </div>
          ))}
        </div>

        <div className="space-y-2 text-sm pt-2">
          <div className="flex justify-between">
            <span className="text-[#6b6863]">Subtotal</span>
            <span>{formatCurrency(order.subtotal, settings.currency_symbol)}</span>
          </div>
          {order.discount_amount > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Discount {order.coupon_code ? `(${order.coupon_code})` : ""}</span>
              <span>-{formatCurrency(order.discount_amount, settings.currency_symbol)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-[#6b6863]">Shipping</span>
            <span>
              {order.shipping_fee === 0
                ? "Free"
                : formatCurrency(order.shipping_fee, settings.currency_symbol)}
            </span>
          </div>
          <div className="flex justify-between font-semibold text-base border-t border-[#e5e2dc] pt-3">
            <span>Total</span>
            <span>{formatCurrency(order.total_amount, settings.currency_symbol)}</span>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 pt-4">
          <Link
            href={`/track-order?order=${encodeURIComponent(order.order_number)}`}
            className="btn-primary flex-1"
          >
            <PackageSearch className="w-4 h-4" /> Track Live Status
          </Link>
          <Link href="/shop" className="btn-secondary flex-1">
            Continue Shopping
          </Link>
        </div>
      </div>
    </div>
  );
}
