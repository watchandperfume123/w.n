"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Search, SlidersHorizontal, X, ShoppingBag } from "lucide-react";
import type { Category, Department, Product, ProductType } from "@/lib/types";
import { ProductCard } from "./ProductCard";
import { CLOTHING_SIZE_PRESETS, SHOE_SIZE_PRESETS } from "@/lib/utils";

interface CatalogBrowserProps {
  title: string;
  subtitle: string;
  fixedType?: ProductType;
  products: Product[];
  total: number;
  categories: Category[];
  configured: boolean;
}

export function CatalogBrowser({
  title,
  subtitle,
  fixedType,
  products,
  total,
  categories,
  configured,
}: CatalogBrowserProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);

  const currentDept = (searchParams.get("department") || "") as Department | "";
  const currentType = (fixedType || searchParams.get("type") || "") as ProductType | "";
  const currentCategory = searchParams.get("category") || "";
  const currentSize = searchParams.get("size") || "";
  const currentColor = searchParams.get("color") || "";
  const currentSort = searchParams.get("sort") || "newest";
  const currentQ = searchParams.get("q") || "";
  const [qInput, setQInput] = useState(currentQ);

  function updateParam(updates: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, val] of Object.entries(updates)) {
      if (!val) next.delete(key);
      else next.set(key, val);
    }
    const qs = next.toString();
    const base = fixedType === "clothing" ? "/clothing" : fixedType === "shoes" ? "/shoes" : "/shop";
    router.push(qs ? `${base}?${qs}` : base);
  }

  function clearAll() {
    setQInput("");
    const base = fixedType === "clothing" ? "/clothing" : fixedType === "shoes" ? "/shoes" : "/shop";
    router.push(base);
  }

  const sizeOptions =
    currentType === "shoes"
      ? Array.from(new Set([...SHOE_SIZE_PRESETS.kids, ...SHOE_SIZE_PRESETS.women, ...SHOE_SIZE_PRESETS.men]))
      : currentType === "clothing"
      ? Array.from(new Set([...CLOTHING_SIZE_PRESETS.men, ...CLOTHING_SIZE_PRESETS.women, ...CLOTHING_SIZE_PRESETS.kids]))
      : Array.from(new Set([...CLOTHING_SIZE_PRESETS.men, ...SHOE_SIZE_PRESETS.men]));

  const visibleCategories = categories.filter((c) => {
    if (fixedType && c.product_type !== fixedType) return false;
    if (currentDept && c.department !== currentDept) return false;
    return true;
  });

  const activeFiltersCount = [
    currentDept,
    !fixedType ? currentType : "",
    currentCategory,
    currentSize,
    currentColor,
    currentQ,
  ].filter(Boolean).length;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      {/* Header */}
      <div className="border-b border-[#e5e2dc] pb-8 mb-8">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] font-medium mb-2">
          W.N. FASHION Collection
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-medium tracking-tight text-[#111110]">
          {title}
        </h1>
        <p className="text-sm text-[#6b6863] mt-3 max-w-2xl">{subtitle}</p>

        {/* Department Tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-6">
          {(["", "men", "women", "kids"] as const).map((dept) => (
            <button
              key={dept || "all"}
              type="button"
              onClick={() => updateParam({ department: dept || null, category: null })}
              className={`px-4 py-2 text-[11px] uppercase tracking-[0.16em] font-medium border transition cursor-pointer ${
                currentDept === dept
                  ? "bg-[#111110] text-white border-[#111110]"
                  : "bg-white text-[#2a2927] border-[#e5e2dc] hover:border-[#111110]"
              }`}
            >
              {dept === "" ? "All Departments" : dept}
            </button>
          ))}
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div className="flex items-center gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            className="btn-ghost py-2 px-4"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters {activeFiltersCount > 0 ? `(${activeFiltersCount})` : ""}
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateParam({ q: qInput.trim() || null });
            }}
            className="flex items-center"
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6b6863] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={qInput}
                onChange={(e) => setQInput(e.target.value)}
                placeholder="Search products..."
                className="field-input pl-8 py-2 w-48 sm:w-64 text-xs"
              />
            </div>
          </form>

          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={clearAll}
              className="inline-flex items-center gap-1 text-xs text-[#6b6863] hover:text-[#111110] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Clear all
            </button>
          )}
        </div>

        <div className="flex items-center gap-4">
          <span className="text-xs text-[#6b6863]">
            {total} {total === 1 ? "item" : "items"}
          </span>
          <select
            value={currentSort}
            onChange={(e) => updateParam({ sort: e.target.value })}
            aria-label="Sort products"
            className="field-input py-2 text-xs w-44"
          >
            <option value="newest">Newest Arrivals</option>
            <option value="featured">Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {/* Filter Panel */}
      {filtersOpen && (
        <div className="bg-white border border-[#e5e2dc] p-6 mb-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {!fixedType && (
            <div>
              <label className="field-label">Collection Type</label>
              <select
                value={currentType}
                onChange={(e) => updateParam({ type: e.target.value || null, category: null })}
                className="field-input text-xs"
              >
                <option value="">Clothing &amp; Shoes</option>
                <option value="clothing">Clothing Only</option>
                <option value="shoes">Shoes Only</option>
              </select>
            </div>
          )}

          <div>
            <label className="field-label">Category</label>
            <select
              value={currentCategory}
              onChange={(e) => updateParam({ category: e.target.value || null })}
              className="field-input text-xs"
            >
              <option value="">All Categories</option>
              {visibleCategories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name} ({c.department})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="field-label">Size</label>
            <select
              value={currentSize}
              onChange={(e) => updateParam({ size: e.target.value || null })}
              className="field-input text-xs"
            >
              <option value="">Any Size</option>
              {sizeOptions.map((sz) => (
                <option key={sz} value={sz}>
                  {sz}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="field-label">Color</label>
            <input
              type="text"
              defaultValue={currentColor}
              onBlur={(e) => updateParam({ color: e.target.value.trim() || null })}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  updateParam({ color: (e.target as HTMLInputElement).value.trim() || null });
                }
              }}
              placeholder="e.g. Black, Ivory, Navy"
              className="field-input text-xs"
            />
          </div>
        </div>
      )}

      {/* Results Grid */}
      {products.length > 0 ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-10 sm:gap-x-6">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="border border-[#e5e2dc] bg-white py-20 px-6 text-center">
          <ShoppingBag className="w-10 h-10 text-[#c9a875] mx-auto mb-4" strokeWidth={1.2} />
          <h2 className="font-serif text-2xl font-medium text-[#111110] mb-2">
            {configured ? "No products match your selection yet" : "Catalog awaiting database connection"}
          </h2>
          <p className="text-sm text-[#6b6863] max-w-md mx-auto mb-6">
            {configured
              ? activeFiltersCount > 0
                ? "Try clearing your search or filters to see all available items."
                : "There are no published products in this collection yet. Administrators can add real products from the Admin Dashboard."
              : "Connect your Supabase project credentials in .env.local (or Vercel Environment Variables) and add your products from the Admin Dashboard."}
          </p>
          {activeFiltersCount > 0 && (
            <button type="button" onClick={clearAll} className="btn-secondary">
              Reset Filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}
