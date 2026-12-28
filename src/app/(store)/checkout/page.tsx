"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Banknote, CreditCard, Lock, ShoppingBag, Tag, AlertCircle } from "lucide-react";
import { useStore } from "@/components/providers/StoreProviders";
import { calculateOrderTotals } from "@/lib/pricing";
import { formatCurrency, PAKISTAN_PROVINCES, PAYMENT_METHOD_LABELS } from "@/lib/utils";
import type { PaymentMethod, SavedAddress } from "@/lib/types";

export default function CheckoutPage() {
  const router = useRouter();
  const { settings, user, cart, clearCart, notify } = useStore();

  // Persistent idempotency key per checkout session to prevent duplicate submissions
  const [idempotencyKey] = useState<string>(() => {
    if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
    return `wnf-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
  });

  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [streetLine1, setStreetLine1] = useState("");
  const [streetLine2, setStreetLine2] = useState("");
  const [city, setCity] = useState("");
  const [province, setProvince] = useState("Punjab");
  const [postalCode, setPostalCode] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cod");

  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checkingCoupon, setCheckingCoupon] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setCustomerEmail((prev) => prev || user.email);
      setCustomerName((prev) => prev || user.fullName || "");
      setCustomerPhone((prev) => prev || user.phone || "");

      fetch("/api/addresses")
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.addresses?.length) {
            setSavedAddresses(data.addresses);
            const def = data.addresses.find((a: SavedAddress) => a.is_default) || data.addresses[0];
            if (def) applyAddress(def);
          }
        })
        .catch(() => {});
    }
  }, [user]);

  function applyAddress(a: SavedAddress) {
    setCustomerName(a.recipient_name);
    setCustomerPhone(a.phone);
    setStreetLine1(a.street_line1);
    setStreetLine2(a.street_line2 || "");
    setCity(a.city);
    setProvince(a.province || "Punjab");
    setPostalCode(a.postal_code || "");
  }

  const totals = useMemo(
    () =>
      calculateOrderTotals({
        items: cart.map((i) => ({
          productType: i.productType,
          unitPrice: i.unitPrice,
          quantity: i.quantity,
        })),
        discountAmount: appliedCoupon?.discountAmount || 0,
        defaultShippingFee: Number(settings.default_shipping_fee || 0),
        freeShippingThreshold: Number(settings.free_shipping_threshold || 0),
        taxPercent: Number(settings.tax_percent || 0),
      }),
    [cart, appliedCoupon, settings]
  );

  async function handleApplyCoupon() {
    if (!couponInput.trim()) return;
    setCouponError(null);
    setCheckingCoupon(true);
    try {
      const res = await fetch("/api/coupons/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: couponInput.trim(),
          items: cart.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAppliedCoupon(null);
        setCouponError(data.error || "Invalid coupon code");
      } else {
        setAppliedCoupon({ code: data.code, discountAmount: Number(data.discountAmount) });
        notify(`Coupon ${data.code} applied`);
      }
    } catch {
      setCouponError("Unable to validate coupon right now.");
    } finally {
      setCheckingCoupon(false);
    }
  }

  async function handlePlaceOrder(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idempotency_key: idempotencyKey,
          payment_method: paymentMethod,
          customer_name: customerName,
          customer_email: customerEmail,
          customer_phone: customerPhone,
          shipping_address: {
            recipient_name: customerName,
            phone: customerPhone,
            street_line1: streetLine1,
            street_line2: streetLine2 || null,
            city,
            province,
            postal_code: postalCode || null,
            country: "Pakistan",
          },
          customer_notes: customerNotes || null,
          coupon_code: appliedCoupon?.code || null,
          items: cart.map((i) => ({ variant_id: i.variantId, quantity: i.quantity })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Order could not be submitted.");
      }

      const orderNumber: string = data.order.order_number;

      // For online payments, initiate real gateway session; never fake success!
      if (paymentMethod !== "cod") {
        const payRes = await fetch("/api/payments/initiate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order_number: orderNumber, customer_email: customerEmail }),
        });
        const payData = await payRes.json();
        clearCart();
        if (payRes.ok && payData.redirectUrl) {
          window.location.href = payData.redirectUrl;
          return;
        }
        // Redirect to confirmation page showing awaiting_verification / clear error
        router.push(
          `/checkout/confirmation/${encodeURIComponent(orderNumber)}?email=${encodeURIComponent(
            customerEmail
          )}&payment_notice=${encodeURIComponent(payData.error || "Online payment pending verification")}`
        );
        return;
      }

      clearCart();
      router.push(
        `/checkout/confirmation/${encodeURIComponent(orderNumber)}?email=${encodeURIComponent(
          customerEmail
        )}`
      );
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Failed to place order.");
    } finally {
      setSubmitting(false);
    }
  }

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center">
        <ShoppingBag className="w-10 h-10 text-[#c9a875] mx-auto mb-3" strokeWidth={1.2} />
        <h1 className="font-serif text-3xl mb-3">Your bag is empty</h1>
        <Link href="/shop" className="btn-primary">
          Continue Shopping
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex items-center justify-between border-b border-[#e5e2dc] pb-5 mb-8">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-1">
            Secure Checkout
          </p>
          <h1 className="font-serif text-4xl font-medium">Complete Your Order</h1>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1.5 text-xs text-[#6b6863]">
          <Lock className="w-3.5 h-3.5" /> Server-verified stock &amp; pricing
        </span>
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left: Form */}
        <div className="lg:col-span-7 space-y-8">
          {!user && (
            <div className="bg-[#f2efe9] border border-[#e5e2dc] px-4 py-3 text-xs flex items-center justify-between gap-3">
              <span>Have an account? Sign in to save addresses &amp; view full order history.</span>
              <Link href="/login?next=/checkout" className="font-semibold underline whitespace-nowrap">
                Sign In
              </Link>
            </div>
          )}

          {savedAddresses.length > 0 && (
            <div className="bg-white border border-[#e5e2dc] p-5">
              <p className="field-label mb-3">Saved Addresses</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {savedAddresses.map((addr) => (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => applyAddress(addr)}
                    className="text-left border border-[#e5e2dc] hover:border-[#111110] p-3 text-xs transition cursor-pointer"
                  >
                    <p className="font-semibold">{addr.label} — {addr.recipient_name}</p>
                    <p className="text-[#6b6863] mt-0.5">{addr.street_line1}, {addr.city}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Customer Contact */}
          <section className="bg-white border border-[#e5e2dc] p-6 space-y-4">
            <h2 className="text-xs uppercase tracking-[0.16em] font-semibold">
              1. Contact Information
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="field-label">Full Name *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="field-input"
                  placeholder="Enter recipient's full name"
                />
              </div>
              <div>
                <label className="field-label">Email Address *</label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="field-input"
                  placeholder="name@example.com"
                />
              </div>
              <div>
                <label className="field-label">Phone / WhatsApp Number *</label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  className="field-input"
                  placeholder="03XX-XXXXXXX"
                />
              </div>
            </div>
          </section>

          {/* Delivery Address */}
          <section className="bg-white border border-[#e5e2dc] p-6 space-y-4">
            <h2 className="text-xs uppercase tracking-[0.16em] font-semibold">
              2. Delivery Address
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="field-label">Street Address *</label>
                <input
                  type="text"
                  required
                  value={streetLine1}
                  onChange={(e) => setStreetLine1(e.target.value)}
                  className="field-input"
                  placeholder="House / Flat #, Street, Sector or Block"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="field-label">Apartment / Landmark (Optional)</label>
                <input
                  type="text"
                  value={streetLine2}
                  onChange={(e) => setStreetLine2(e.target.value)}
                  className="field-input"
                  placeholder="Nearby landmark or floor"
                />
              </div>
              <div>
                <label className="field-label">City *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="field-input"
                  placeholder="e.g. Lahore, Karachi, Islamabad"
                />
              </div>
              <div>
                <label className="field-label">Province *</label>
                <select
                  value={province}
                  onChange={(e) => setProvince(e.target.value)}
                  className="field-input"
                >
                  {PAKISTAN_PROVINCES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="field-label">Postal Code</label>
                <input
                  type="text"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="field-input"
                  placeholder="Optional"
                />
              </div>
              <div>
                <label className="field-label">Country</label>
                <input type="text" value="Pakistan" disabled className="field-input bg-[#f2efe9]" />
              </div>
              <div className="sm:col-span-2">
                <label className="field-label">Delivery Notes (Optional)</label>
                <textarea
                  rows={2}
                  value={customerNotes}
                  onChange={(e) => setCustomerNotes(e.target.value)}
                  className="field-input"
                  placeholder="Any special delivery instructions..."
                />
              </div>
            </div>
          </section>

          {/* Payment Method */}
          <section className="bg-white border border-[#e5e2dc] p-6 space-y-4">
            <h2 className="text-xs uppercase tracking-[0.16em] font-semibold">
              3. Payment Method
            </h2>
            <div className="space-y-3">
              {settings.cod_enabled && (
                <label
                  className={`flex items-start gap-3 p-4 border cursor-pointer transition ${
                    paymentMethod === "cod" ? "border-[#111110] bg-[#faf9f6]" : "border-[#e5e2dc]"
                  }`}
                >
                  <input
                    type="radio"
                    name="payment_method"
                    checked={paymentMethod === "cod"}
                    onChange={() => setPaymentMethod("cod")}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-semibold flex items-center gap-2">
                      <Banknote className="w-4 h-4 text-[#9a7b4f]" /> Cash on Delivery (COD)
                    </p>
                    <p className="text-xs text-[#6b6863] mt-0.5">
                      Pay in cash when your parcel is delivered to your doorstep.
                    </p>
                  </div>
                </label>
              )}

              {settings.online_payment_enabled && (
                <label
                  className={`flex items-start gap-3 p-4 border cursor-pointer transition ${
                    paymentMethod === settings.payment_provider
                      ? "border-[#111110] bg-[#faf9f6]"
                      : "border-[#e5e2dc]"
                  }`}
                >
                  <input
                    type="radio"
                    name="payment_method"
                    checked={paymentMethod === settings.payment_provider}
                    onChange={() => setPaymentMethod(settings.payment_provider)}
                    className="mt-1"
                  />
                  <div className="flex-1">
                    <p className="text-sm font-semibold flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-[#9a7b4f]" />{" "}
                      {PAYMENT_METHOD_LABELS[settings.payment_provider]}
                    </p>
                    <p className="text-xs text-[#6b6863] mt-0.5">
                      Secure online checkout. Order is only marked paid after verified payment confirmation.
                    </p>
                  </div>
                </label>
              )}
            </div>
          </section>

          {submitError && (
            <div className="border border-rose-300 bg-rose-50 text-rose-900 p-4 text-sm flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}
        </div>

        {/* Right: Summary */}
        <aside className="lg:col-span-5">
          <div className="bg-white border border-[#e5e2dc] p-6 sticky top-28 space-y-5">
            <h2 className="text-xs uppercase tracking-[0.16em] font-semibold border-b border-[#e5e2dc] pb-3">
              Your Order ({cart.reduce((s, i) => s + i.quantity, 0)})
            </h2>

            <div className="max-h-72 overflow-y-auto divide-y divide-[#e5e2dc]">
              {cart.map((item) => (
                <div key={item.variantId} className="py-3 flex items-center gap-3 text-xs">
                  <div className="w-12 h-16 bg-[#f2efe9] border border-[#e5e2dc] overflow-hidden shrink-0">
                    {item.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-[#111110] truncate">{item.name}</p>
                    <p className="text-[#6b6863]">
                      {item.size} / {item.color} &times; {item.quantity}
                    </p>
                  </div>
                  <span className="font-semibold">
                    {formatCurrency(item.unitPrice * item.quantity, settings.currency_symbol)}
                  </span>
                </div>
              ))}
            </div>

            {/* Coupon */}
            <div className="pt-2 border-t border-[#e5e2dc]">
              <label className="field-label flex items-center gap-1.5">
                <Tag className="w-3 h-3" /> Discount Code
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Enter coupon code"
                  className="field-input text-xs"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  disabled={checkingCoupon || !couponInput.trim()}
                  className="btn-ghost py-2 px-4 whitespace-nowrap"
                >
                  {checkingCoupon ? "..." : "Apply"}
                </button>
              </div>
              {couponError && <p className="text-xs text-rose-700 mt-1.5">{couponError}</p>}
              {appliedCoupon && (
                <p className="text-xs text-emerald-700 mt-1.5">
                  Applied <strong>{appliedCoupon.code}</strong> (-{formatCurrency(appliedCoupon.discountAmount, settings.currency_symbol)})
                </p>
              )}
            </div>

            <div className="space-y-2.5 text-sm border-t border-[#e5e2dc] pt-4">
              <div className="flex justify-between">
                <span className="text-[#6b6863]">Subtotal</span>
                <span>{formatCurrency(totals.subtotal, settings.currency_symbol)}</span>
              </div>
              {totals.discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Discount</span>
                  <span>-{formatCurrency(totals.discountAmount, settings.currency_symbol)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-[#6b6863]">Shipping</span>
                <span>
                  {totals.shippingFee === 0
                    ? "Free"
                    : formatCurrency(totals.shippingFee, settings.currency_symbol)}
                </span>
              </div>
              {totals.taxAmount > 0 && (
                <div className="flex justify-between">
                  <span className="text-[#6b6863]">Tax ({settings.tax_percent}%)</span>
                  <span>{formatCurrency(totals.taxAmount, settings.currency_symbol)}</span>
                </div>
              )}
              <div className="flex justify-between text-base font-semibold border-t border-[#e5e2dc] pt-3">
                <span>Total</span>
                <span>{formatCurrency(totals.totalAmount, settings.currency_symbol)}</span>
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-4">
              {submitting ? "Placing Secure Order..." : `Place Order — ${formatCurrency(totals.totalAmount, settings.currency_symbol)}`}
            </button>
          </div>
        </aside>
      </form>
    </div>
  );
}
