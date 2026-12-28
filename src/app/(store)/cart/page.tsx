"use client";

import Link from "next/link";
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useStore } from "@/components/providers/StoreProviders";
import { calculateOrderTotals } from "@/lib/pricing";
import { formatCurrency } from "@/lib/utils";

export default function CartPage() {
  const { settings, cart, updateQuantity, removeFromCart } = useStore();

  const totals = calculateOrderTotals({
    items: cart.map((i) => ({
      productType: i.productType,
      unitPrice: i.unitPrice,
      quantity: i.quantity,
    })),
    defaultShippingFee: Number(settings.default_shipping_fee || 0),
    freeShippingThreshold: Number(settings.free_shipping_threshold || 0),
    taxPercent: Number(settings.tax_percent || 0),
  });

  if (cart.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-24 text-center">
        <ShoppingBag className="w-12 h-12 text-[#c9a875] mx-auto mb-4" strokeWidth={1.2} />
        <h1 className="font-serif text-4xl font-medium mb-3">Your Bag Is Empty</h1>
        <p className="text-sm text-[#6b6863] mb-8">
          Explore our latest Men&apos;s, Women&apos;s, and Kids&apos; clothing and footwear collections.
        </p>
        <div className="flex justify-center gap-3 flex-wrap">
          <Link href="/clothing" className="btn-primary">
            Shop Clothing
          </Link>
          <Link href="/shoes" className="btn-secondary">
            Shop Shoes
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <h1 className="font-serif text-4xl font-medium border-b border-[#e5e2dc] pb-5 mb-8">
        Shopping Bag
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Items */}
        <div className="lg:col-span-8 space-y-4">
          {cart.map((item) => (
            <div
              key={item.variantId}
              className="bg-white border border-[#e5e2dc] p-4 sm:p-5 flex gap-4 sm:gap-6"
            >
              <Link
                href={`/products/${item.slug}`}
                className="w-24 h-32 bg-[#f2efe9] border border-[#e5e2dc] shrink-0 overflow-hidden"
              >
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#9c9890]">
                    <ShoppingBag className="w-6 h-6" strokeWidth={1.2} />
                  </div>
                )}
              </Link>

              <div className="flex-1 flex flex-col justify-between min-w-0">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-[0.16em] text-[#9a7b4f]">
                      {item.department} &middot; {item.productType}
                    </p>
                    <Link
                      href={`/products/${item.slug}`}
                      className="font-medium text-sm sm:text-base hover:text-[#9a7b4f] transition line-clamp-1"
                    >
                      {item.name}
                    </Link>
                    <p className="text-xs text-[#6b6863] mt-1">
                      Size: <strong className="text-[#111110]">{item.size}</strong> &middot; Color:{" "}
                      <strong className="text-[#111110]">{item.color}</strong> &middot;{" "}
                      <span className="font-mono text-[11px]">{item.sku}</span>
                    </p>
                  </div>
                  <p className="text-sm font-semibold whitespace-nowrap">
                    {formatCurrency(item.unitPrice * item.quantity, settings.currency_symbol)}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-4">
                  <div className="inline-flex items-center border border-[#e5e2dc]">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                      aria-label="Decrease quantity"
                      className="px-2.5 py-1.5 hover:bg-[#f2efe9] cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-9 text-center text-xs font-medium">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                      aria-label="Increase quantity"
                      className="px-2.5 py-1.5 hover:bg-[#f2efe9] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeFromCart(item.variantId)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#6b6863] hover:text-rose-700 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <aside className="lg:col-span-4">
          <div className="bg-white border border-[#e5e2dc] p-6 sticky top-28">
            <h2 className="text-xs uppercase tracking-[0.16em] font-semibold border-b border-[#e5e2dc] pb-3 mb-4">
              Order Summary
            </h2>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-[#6b6863]">Subtotal</span>
                <span>{formatCurrency(totals.subtotal, settings.currency_symbol)}</span>
              </div>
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
              <div className="border-t border-[#e5e2dc] pt-3 flex justify-between font-semibold text-base">
                <span>Estimated Total</span>
                <span>{formatCurrency(totals.totalAmount, settings.currency_symbol)}</span>
              </div>
            </div>

            {settings.free_shipping_threshold > 0 && totals.shippingFee > 0 && (
              <p className="text-xs text-[#7d613a] bg-[#f2efe9] p-3 mt-4">
                Add{" "}
                <strong>
                  {formatCurrency(
                    settings.free_shipping_threshold - totals.subtotal,
                    settings.currency_symbol
                  )}
                </strong>{" "}
                more for free nationwide shipping.
              </p>
            )}

            <Link href="/checkout" className="btn-primary w-full mt-6 py-3.5">
              Proceed to Checkout <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <p className="text-[11px] text-[#6b6863] text-center mt-3">
              Prices &amp; stock are verified on the server at checkout.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
