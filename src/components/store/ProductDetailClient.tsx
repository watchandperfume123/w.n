"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  Star,
  Truck,
  ShieldCheck,
  MessageCircle,
} from "lucide-react";
import type { Product, Review } from "@/lib/types";
import { useStore } from "@/components/providers/StoreProviders";
import {
  buildWhatsAppUrl,
  formatCurrency,
  formatShortDate,
  getEffectiveUnitPrice,
  getVariantInventory,
} from "@/lib/utils";
import { ProductCard } from "./ProductCard";

export function ProductDetailClient({
  product,
  initialReviews,
  related,
}: {
  product: Product;
  initialReviews: Review[];
  related: Product[];
}) {
  const { settings, addToCart, wishlistIds, toggleWishlist, user, notify } = useStore();
  const variants = useMemo(
    () => (product.product_variants || []).filter((v) => v.is_active),
    [product.product_variants]
  );

  const images = useMemo(
    () =>
      (product.product_images || [])
        .slice()
        .sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order),
    [product.product_images]
  );

  const colors = useMemo(
    () =>
      Array.from(new Map(variants.map((v) => [v.color, v.color_hex])).entries()).map(
        ([name, hex]) => ({ name, hex })
      ),
    [variants]
  );

  const [selectedColor, setSelectedColor] = useState<string>(colors[0]?.name || "");
  const sizesForColor = useMemo(
    () => variants.filter((v) => v.color === selectedColor),
    [variants, selectedColor]
  );

  const [selectedSize, setSelectedSize] = useState<string>(() => {
    const firstAvailable = sizesForColor.find((v) => getVariantInventory(v).availableQuantity > 0);
    return firstAvailable?.size || sizesForColor[0]?.size || "";
  });

  const activeVariant = useMemo(
    () => variants.find((v) => v.color === selectedColor && v.size === selectedSize) || null,
    [variants, selectedColor, selectedSize]
  );

  const activeStock = activeVariant ? getVariantInventory(activeVariant).availableQuantity : 0;
  const [quantity, setQuantity] = useState(1);
  const [activeImgIdx, setActiveImgIdx] = useState(0);

  // Reviews state
  const [reviews, setReviews] = useState<Review[]>(initialReviews);
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState("");
  const [reviewComment, setReviewComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const pricing = getEffectiveUnitPrice(
    Number(product.base_price),
    Number(product.discount_percent),
    activeVariant?.price_override
  );

  const saved = wishlistIds.includes(product.id);
  const avgRating =
    reviews.length > 0
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : 0;

  function handleColorChange(nextColor: string) {
    setSelectedColor(nextColor);
    const matching = variants.filter((v) => v.color === nextColor);
    const hasCurrentSize = matching.some((v) => v.size === selectedSize);
    if (!hasCurrentSize) {
      const firstAvail = matching.find((v) => getVariantInventory(v).availableQuantity > 0);
      setSelectedSize(firstAvail?.size || matching[0]?.size || "");
    }
    setQuantity(1);
    const colorImgIdx = images.findIndex(
      (i) => i.color && i.color.toLowerCase() === nextColor.toLowerCase()
    );
    if (colorImgIdx >= 0) setActiveImgIdx(colorImgIdx);
  }

  function handleAddToCart() {
    if (!activeVariant) {
      notify("Please select a size and color.", "error");
      return;
    }
    if (activeStock < 1) {
      notify("Selected size and color is currently out of stock.", "error");
      return;
    }
    addToCart({
      variantId: activeVariant.id,
      productId: product.id,
      slug: product.slug,
      name: product.name,
      productType: product.product_type,
      department: product.department,
      sku: activeVariant.sku,
      size: activeVariant.size,
      color: activeVariant.color,
      colorHex: activeVariant.color_hex,
      unitPrice: pricing.unitPrice,
      originalPrice: pricing.originalPrice,
      imageUrl: images[0]?.url || null,
      quantity: Math.min(quantity, activeStock),
      maxStock: activeStock,
    });
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      notify("Please sign in to submit a review.", "info");
      return;
    }
    setSubmittingReview(true);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(product.slug)}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, title: reviewTitle, comment: reviewComment }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not submit review");
      setReviews((prev) => [data.review, ...prev.filter((r) => r.user_id !== data.review.user_id)]);
      setReviewTitle("");
      setReviewComment("");
      notify("Thank you! Your review has been published.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to save review", "error");
    } finally {
      setSubmittingReview(false);
    }
  }

  const waInquiry = settings.whatsapp_number
    ? buildWhatsAppUrl(
        settings.whatsapp_number,
        `Assalam-o-Alaikum! I have a question about "${product.name}" (SKU: ${activeVariant?.sku || product.sku_prefix}).`
      )
    : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
      {/* Breadcrumb */}
      <nav className="text-[11px] uppercase tracking-[0.15em] text-[#6b6863] mb-8 flex items-center gap-2 flex-wrap">
        <Link href="/" className="hover:text-[#111110]">Home</Link>
        <span>/</span>
        <Link href={product.product_type === "clothing" ? "/clothing" : "/shoes"} className="hover:text-[#111110]">
          {product.product_type}
        </Link>
        <span>/</span>
        <Link
          href={`/${product.product_type}?department=${product.department}`}
          className="hover:text-[#111110]"
        >
          {product.department}
        </Link>
        <span>/</span>
        <span className="text-[#111110]">{product.name}</span>
      </nav>

      {/* Main Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
        {/* Gallery */}
        <div className="lg:col-span-7 flex flex-col-reverse sm:flex-row gap-4">
          {images.length > 1 && (
            <div className="flex sm:flex-col gap-3 overflow-x-auto sm:w-20 shrink-0">
              {images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImgIdx(idx)}
                  className={`aspect-[3/4] w-16 sm:w-full border overflow-hidden shrink-0 cursor-pointer transition ${
                    activeImgIdx === idx ? "border-[#111110]" : "border-[#e5e2dc] opacity-70 hover:opacity-100"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={img.url} alt={img.alt_text || product.name} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <div className="flex-1 aspect-[3/4] bg-[#f2efe9] border border-[#e5e2dc] overflow-hidden relative">
            {images[activeImgIdx]?.url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={images[activeImgIdx].url}
                alt={images[activeImgIdx].alt_text || product.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-[#9c9890] gap-2">
                <ShoppingBag className="w-12 h-12" strokeWidth={1.1} />
                <span className="text-xs uppercase tracking-[0.18em]">No image uploaded yet</span>
              </div>
            )}
          </div>
        </div>

        {/* Purchase Panel */}
        <div className="lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between gap-3 mb-2">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] font-medium">
              {product.brand} &middot; {product.department} {product.product_type}
            </p>
            {activeVariant && (
              <span className="text-[11px] text-[#6b6863] font-mono">SKU: {activeVariant.sku}</span>
            )}
          </div>

          <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#111110] leading-tight mb-3">
            {product.name}
          </h1>

          {reviews.length > 0 && (
            <div className="flex items-center gap-2 mb-4 text-xs text-[#6b6863]">
              <div className="flex text-[#9a7b4f]">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star
                    key={n}
                    className="w-3.5 h-3.5"
                    fill={n <= Math.round(avgRating) ? "currentColor" : "none"}
                  />
                ))}
              </div>
              <span>
                {avgRating.toFixed(1)} ({reviews.length} {reviews.length === 1 ? "review" : "reviews"})
              </span>
            </div>
          )}

          <div className="flex items-baseline gap-3 pb-6 mb-6 border-b border-[#e5e2dc]">
            <span className="text-2xl font-semibold text-[#111110]">
              {formatCurrency(pricing.unitPrice, settings.currency_symbol)}
            </span>
            {pricing.hasDiscount && (
              <>
                <span className="text-base text-[#9c9890] line-through">
                  {formatCurrency(pricing.originalPrice, settings.currency_symbol)}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-[0.14em] bg-[#111110] text-white px-2 py-0.5">
                  Save {Math.round(Number(product.discount_percent))}%
                </span>
              </>
            )}
          </div>

          {/* Color Selector */}
          {colors.length > 0 && (
            <div className="mb-6">
              <p className="field-label mb-2.5">
                Color: <span className="text-[#111110] font-semibold">{selectedColor}</span>
              </p>
              <div className="flex flex-wrap gap-2.5">
                {colors.map((c) => {
                  const selected = c.name === selectedColor;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => handleColorChange(c.name)}
                      className={`inline-flex items-center gap-2 px-3 py-2 border text-xs transition cursor-pointer ${
                        selected
                          ? "border-[#111110] bg-[#111110] text-white"
                          : "border-[#e5e2dc] bg-white text-[#111110] hover:border-[#111110]"
                      }`}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-white/50"
                        style={{ backgroundColor: c.hex }}
                      />
                      {c.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Size Selector */}
          {sizesForColor.length > 0 && (
            <div className="mb-6">
              <div className="flex items-center justify-between mb-2.5">
                <p className="field-label mb-0">
                  {product.product_type === "shoes" ? "Shoe Size" : "Size"}:{" "}
                  <span className="text-[#111110] font-semibold">{selectedSize}</span>
                </p>
                {activeVariant && (
                  <span
                    className={`text-[11px] font-medium ${
                      activeStock > 5
                        ? "text-emerald-700"
                        : activeStock > 0
                        ? "text-amber-700"
                        : "text-rose-700"
                    }`}
                  >
                    {activeStock > 5
                      ? `In stock (${activeStock} available)`
                      : activeStock > 0
                      ? `Low stock — only ${activeStock} left`
                      : "Out of stock"}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {sizesForColor.map((v) => {
                  const stock = getVariantInventory(v).availableQuantity;
                  const selected = v.size === selectedSize;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedSize(v.size);
                        setQuantity(1);
                      }}
                      className={`min-w-[54px] px-3 py-2.5 text-xs font-medium border transition cursor-pointer ${
                        selected
                          ? "bg-[#111110] text-white border-[#111110]"
                          : stock === 0
                          ? "bg-[#f2efe9] text-[#9c9890] border-[#e5e2dc] line-through"
                          : "bg-white text-[#111110] border-[#e5e2dc] hover:border-[#111110]"
                      }`}
                    >
                      {v.size}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity + Add to Cart */}
          <div className="flex items-stretch gap-3 mb-4">
            <div className="flex items-center border border-[#e5e2dc] bg-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="px-3 py-3 text-[#111110] hover:bg-[#f2efe9] cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="w-10 text-center text-sm font-medium">{quantity}</span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(Math.max(activeStock, 1), q + 1, 50))}
                aria-label="Increase quantity"
                className="px-3 py-3 text-[#111110] hover:bg-[#f2efe9] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={handleAddToCart}
              disabled={!activeVariant || activeStock < 1}
              className="btn-primary flex-1 py-3.5"
            >
              <ShoppingBag className="w-4 h-4" />
              {activeStock < 1 ? "Out of Stock" : "Add to Bag"}
            </button>

            <button
              type="button"
              onClick={() => toggleWishlist(product.id)}
              aria-label="Save to wishlist"
              className="px-4 border border-[#e5e2dc] bg-white hover:border-[#111110] transition cursor-pointer"
            >
              <Heart className="w-4 h-4" fill={saved ? "currentColor" : "none"} />
            </button>
          </div>

          {waInquiry && (
            <a
              href={waInquiry}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost w-full mb-6 text-emerald-800 border-emerald-200 hover:border-emerald-700"
            >
              <MessageCircle className="w-4 h-4" /> Ask About This Item on WhatsApp
            </a>
          )}

          {/* Description & Details */}
          <div className="space-y-5 border-t border-[#e5e2dc] pt-6 text-sm text-[#3d3b37] leading-relaxed">
            {product.description && (
              <div>
                <h2 className="field-label text-[#111110]">Description</h2>
                <p className="whitespace-pre-line">{product.description}</p>
              </div>
            )}
            {product.material_care && (
              <div>
                <h2 className="field-label text-[#111110]">Material &amp; Care</h2>
                <p className="whitespace-pre-line">{product.material_care}</p>
              </div>
            )}
            {product.size_guide && (
              <div>
                <h2 className="field-label text-[#111110]">Size &amp; Fit Guide</h2>
                <p className="whitespace-pre-line">{product.size_guide}</p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-3">
              <div className="border border-[#e5e2dc] bg-white p-3.5 flex items-center gap-2.5 text-xs">
                <Truck className="w-4 h-4 text-[#9a7b4f] shrink-0" />
                <span>Nationwide Delivery</span>
              </div>
              <div className="border border-[#e5e2dc] bg-white p-3.5 flex items-center gap-2.5 text-xs">
                <ShieldCheck className="w-4 h-4 text-[#9a7b4f] shrink-0" />
                <span>Cash on Delivery</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-20 pt-14 border-t border-[#e5e2dc]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5">
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-1">
              Customer Feedback
            </p>
            <h2 className="font-serif text-3xl font-medium mb-4">Reviews</h2>

            <form onSubmit={handleReviewSubmit} className="bg-white border border-[#e5e2dc] p-6 space-y-4">
              <h3 className="text-xs uppercase tracking-[0.14em] font-semibold">Write a Review</h3>
              <div>
                <label className="field-label">Rating</label>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      aria-label={`Rate ${n} stars`}
                      className="text-[#9a7b4f] cursor-pointer"
                    >
                      <Star className="w-5 h-5" fill={n <= rating ? "currentColor" : "none"} />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="field-label">Headline (Optional)</label>
                <input
                  type="text"
                  value={reviewTitle}
                  onChange={(e) => setReviewTitle(e.target.value)}
                  className="field-input"
                  placeholder="Summary of your experience"
                />
              </div>
              <div>
                <label className="field-label">Your Review</label>
                <textarea
                  required
                  minLength={5}
                  rows={3}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  className="field-input"
                  placeholder="Share feedback on sizing, fabric, comfort, or quality..."
                />
              </div>
              <button type="submit" disabled={submittingReview} className="btn-primary w-full">
                {submittingReview ? "Publishing..." : user ? "Submit Review" : "Sign In to Review"}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-4">
            {reviews.length === 0 ? (
              <div className="border border-[#e5e2dc] bg-white p-10 text-center text-sm text-[#6b6863]">
                No customer reviews yet. Be the first to review this piece.
              </div>
            ) : (
              reviews.map((rev) => (
                <div key={rev.id} className="border border-[#e5e2dc] bg-white p-6">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{rev.reviewer_name}</span>
                      {rev.is_verified_purchase && (
                        <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.12em] text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5">
                          <Check className="w-3 h-3" /> Verified Buyer
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-[#6b6863]">{formatShortDate(rev.created_at)}</span>
                  </div>
                  <div className="flex text-[#9a7b4f] mb-2">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} className="w-3.5 h-3.5" fill={n <= rev.rating ? "currentColor" : "none"} />
                    ))}
                  </div>
                  {rev.title && <p className="text-sm font-semibold mb-1">{rev.title}</p>}
                  <p className="text-sm text-[#3d3b37] leading-relaxed">{rev.comment}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="mt-20 pt-14 border-t border-[#e5e2dc]">
          <h2 className="font-serif text-3xl font-medium mb-8">You May Also Like</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-10 sm:gap-x-6">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
