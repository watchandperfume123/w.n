"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { useStore } from "@/components/providers/StoreProviders";
import { ProductCard } from "@/components/store/ProductCard";
import type { Product } from "@/lib/types";

export default function WishlistPage() {
  const { user, authLoading, wishlistIds } = useStore();
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    fetch("/api/wishlist")
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((data) => {
        const products = (data.items || [])
          .map((row: { products: Product | null }) => row.products)
          .filter(Boolean) as Product[];
        setItems(products);
      })
      .finally(() => setLoading(false));
  }, [user, authLoading, wishlistIds.length]);

  if (!authLoading && !user) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-24 text-center">
        <Heart className="w-10 h-10 text-[#c9a875] mx-auto mb-3" strokeWidth={1.3} />
        <h1 className="font-serif text-4xl font-medium mb-3">Your Wishlist</h1>
        <p className="text-sm text-[#6b6863] mb-8">
          Sign in to save your favorite clothing and footwear pieces across devices.
        </p>
        <Link href="/login?next=/wishlist" className="btn-primary">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <h1 className="font-serif text-4xl font-medium border-b border-[#e5e2dc] pb-5 mb-8">
        Saved Wishlist
      </h1>
      {loading ? (
        <p className="text-sm text-[#6b6863]">Loading saved items...</p>
      ) : items.length === 0 ? (
        <div className="bg-white border border-[#e5e2dc] py-16 text-center">
          <Heart className="w-9 h-9 text-[#c9a875] mx-auto mb-3" strokeWidth={1.2} />
          <p className="text-sm text-[#6b6863] mb-6">You haven&apos;t saved any items yet.</p>
          <Link href="/shop" className="btn-primary">
            Explore Collection
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-x-4 gap-y-10 sm:gap-x-6">
          {items.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}
