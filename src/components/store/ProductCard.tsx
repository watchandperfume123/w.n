"use client";

import Link from "next/link";
import { Heart, ShoppingBag } from "lucide-react";
import type { Product } from "@/lib/types";
import { useStore } from "@/components/providers/StoreProviders";
import { formatCurrency, getEffectiveUnitPrice, getVariantInventory } from "@/lib/utils";

export function ProductCard({ product }: { product: Product }) {
  const { settings, wishlistIds, toggleWishlist } = useStore();
  const saved = wishlistIds.includes(product.id);

  const images = (product.product_images || []).slice().sort(
    (a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order
  );
  const coverUrl = images[0]?.url || null;

  const variants = (product.product_variants || []).filter((v) => v.is_active);
  const totalAvailable = variants.reduce(
    (sum, v) => sum + getVariantInventory(v).availableQuantity,
    0
  );
  const uniqueColors = Array.from(
    new Map(variants.map((v) => [v.color, v.color_hex])).entries()
  );

  const { unitPrice, originalPrice, hasDiscount } = getEffectiveUnitPrice(
    Number(product.base_price),
    Number(product.discount_percent)
  );

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[3/4] bg-[#f2efe9] overflow-hidden border border-[#e5e2dc]">
        <Link href={`/products/${product.slug}`} className="block w-full h-full">
          {coverUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={coverUrl}
              alt={product.name}
              className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-105"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center text-[#9c9890] gap-2">
              <ShoppingBag className="w-8 h-8" strokeWidth={1.2} />
              <span className="text-[10px] uppercase tracking-[0.18em]">
                {product.product_type}
              </span>
            </div>
          )}
        </Link>

        {/* Badges */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          {hasDiscount && (
            <span className="bg-[#111110] text-white text-[10px] font-semibold uppercase tracking-[0.14em] px-2.5 py-1">
              -{Math.round(Number(product.discount_percent))}%
            </span>
          )}
          {totalAvailable === 0 && (
            <span className="bg-white/90 text-[#6b6863] border border-[#e5e2dc] text-[10px] font-semibold uppercase tracking-[0.14em] px-2.5 py-1">
              Sold Out
            </span>
          )}
        </div>

        {/* Wishlist toggle */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.id)}
          aria-label={saved ? "Remove from wishlist" : "Add to wishlist"}
          className="absolute top-3 right-3 w-9 h-9 bg-white/90 backdrop-blur-sm border border-[#e5e2dc] flex items-center justify-center text-[#111110] hover:bg-[#111110] hover:text-white transition cursor-pointer"
        >
          <Heart className="w-4 h-4" fill={saved ? "currentColor" : "none"} strokeWidth={1.6} />
        </button>

        {/* Quick View bar */}
        <Link
          href={`/products/${product.slug}`}
          className="absolute inset-x-0 bottom-0 bg-[#111110]/90 text-white text-center text-[10px] font-medium uppercase tracking-[0.18em] py-3 translate-y-full group-hover:translate-y-0 transition-transform duration-300"
        >
          Select Size &amp; Color
        </Link>
      </div>

      <div className="pt-3.5 flex flex-col gap-1">
        <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.15em] text-[#6b6863]">
          <span>
            {product.department} &middot; {product.product_type}
          </span>
          {uniqueColors.length > 0 && (
            <span className="inline-flex items-center gap-1">
              {uniqueColors.slice(0, 4).map(([name, hex]) => (
                <span
                  key={name}
                  title={name}
                  className="w-2.5 h-2.5 rounded-full border border-[#d6d2ca]"
                  style={{ backgroundColor: hex }}
                />
              ))}
              {uniqueColors.length > 4 && <span>+{uniqueColors.length - 4}</span>}
            </span>
          )}
        </div>

        <Link
          href={`/products/${product.slug}`}
          className="text-sm font-medium text-[#111110] hover:text-[#9a7b4f] transition line-clamp-1"
        >
          {product.name}
        </Link>

        <div className="flex items-center gap-2 text-sm">
          <span className="font-semibold text-[#111110]">
            {formatCurrency(unitPrice, settings.currency_symbol)}
          </span>
          {hasDiscount && (
            <span className="text-xs text-[#9c9890] line-through">
              {formatCurrency(originalPrice, settings.currency_symbol)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
