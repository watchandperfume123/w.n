"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ImagePlus,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
  Upload,
  Check,
} from "lucide-react";
import type { Category, Department, Product, ProductType } from "@/lib/types";
import { useStore } from "@/components/providers/StoreProviders";
import {
  CLOTHING_SIZE_PRESETS,
  SHOE_SIZE_PRESETS,
  formatCurrency,
  getEffectiveUnitPrice,
  getVariantInventory,
} from "@/lib/utils";

interface VariantDraft {
  id?: string;
  sku: string;
  size: string;
  color: string;
  color_hex: string;
  price_override: string;
  stock_quantity: string;
  low_stock_threshold: string;
  is_active: boolean;
}

interface ImageDraft {
  url: string;
  alt_text: string;
  color: string;
  is_primary: boolean;
}

export function ProductManager({ productType }: { productType: ProductType }) {
  const { settings, notify } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [deptFilter, setDeptFilter] = useState<"" | Department>("");
  const [search, setSearch] = useState("");

  // Drawer / Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  // Form fields
  const [name, setName] = useState("");
  const [department, setDepartment] = useState<Department>("men");
  const [categoryId, setCategoryId] = useState("");
  const [brand, setBrand] = useState("W.N. FASHION");
  const [skuPrefix, setSkuPrefix] = useState("");
  const [description, setDescription] = useState("");
  const [materialCare, setMaterialCare] = useState("");
  const [sizeGuide, setSizeGuide] = useState("");
  const [basePrice, setBasePrice] = useState("");
  const [compareAtPrice, setCompareAtPrice] = useState("");
  const [discountPercent, setDiscountPercent] = useState("0");
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);
  const [images, setImages] = useState<ImageDraft[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [variants, setVariants] = useState<VariantDraft[]>([]);

  // Quick matrix helper
  const [matrixColor, setMatrixColor] = useState("Black");
  const [matrixHex, setMatrixHex] = useState("#111110");
  const [matrixStock, setMatrixStock] = useState("10");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ type: productType });
      if (deptFilter) params.set("department", deptFilter);
      if (search.trim()) params.set("q", search.trim());
      const [pRes, cRes] = await Promise.all([
        fetch(`/api/admin/products?${params.toString()}`),
        fetch("/api/admin/categories"),
      ]);
      if (pRes.ok) {
        const pd = await pRes.json();
        setProducts(pd.products || []);
      }
      if (cRes.ok) {
        const cd = await cRes.json();
        setCategories(
          (cd.categories || []).filter((c: Category) => c.product_type === productType)
        );
      }
    } finally {
      setLoading(false);
    }
  }, [productType, deptFilter, search]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sizePresets =
    productType === "shoes"
      ? SHOE_SIZE_PRESETS[department]
      : CLOTHING_SIZE_PRESETS[department];

  function openNew() {
    setEditingId(null);
    setName("");
    setDepartment("men");
    setCategoryId("");
    setBrand("W.N. FASHION");
    setSkuPrefix(productType === "shoes" ? "WNF-SH-" : "WNF-CL-");
    setDescription("");
    setMaterialCare("");
    setSizeGuide("");
    setBasePrice("");
    setCompareAtPrice("");
    setDiscountPercent("0");
    setIsFeatured(false);
    setIsActive(true);
    setImages([]);
    setImageUrlInput("");
    setVariants([
      {
        sku: "",
        size: productType === "shoes" ? "41" : "M",
        color: "Black",
        color_hex: "#111110",
        price_override: "",
        stock_quantity: "10",
        low_stock_threshold: "5",
        is_active: true,
      },
    ]);
    setEditorOpen(true);
  }

  function openEdit(p: Product) {
    setEditingId(p.id);
    setName(p.name);
    setDepartment(p.department);
    setCategoryId(p.category_id || "");
    setBrand(p.brand);
    setSkuPrefix(p.sku_prefix);
    setDescription(p.description || "");
    setMaterialCare(p.material_care || "");
    setSizeGuide(p.size_guide || "");
    setBasePrice(String(p.base_price));
    setCompareAtPrice(p.compare_at_price ? String(p.compare_at_price) : "");
    setDiscountPercent(String(p.discount_percent || 0));
    setIsFeatured(p.is_featured);
    setIsActive(p.is_active);
    setImages(
      (p.product_images || []).map((img) => ({
        url: img.url,
        alt_text: img.alt_text || "",
        color: img.color || "",
        is_primary: img.is_primary,
      }))
    );
    setVariants(
      (p.product_variants || []).map((v) => {
        const inv = getVariantInventory(v);
        return {
          id: v.id,
          sku: v.sku,
          size: v.size,
          color: v.color,
          color_hex: v.color_hex,
          price_override: v.price_override !== null ? String(v.price_override) : "",
          stock_quantity: String(inv.stockQuantity),
          low_stock_threshold: String(inv.lowStockThreshold),
          is_active: v.is_active,
        };
      })
    );
    setEditorOpen(true);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", productType);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setImages((prev) => [
        ...prev,
        { url: data.url, alt_text: name || productType, color: "", is_primary: prev.length === 0 },
      ]);
      notify("Image uploaded to Supabase Storage.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Image upload failed", "error");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  function addImageUrl() {
    const clean = imageUrlInput.trim();
    if (!clean) return;
    setImages((prev) => [
      ...prev,
      { url: clean, alt_text: name || productType, color: "", is_primary: prev.length === 0 },
    ]);
    setImageUrlInput("");
  }

  function generatePresetVariants() {
    const prefix = (skuPrefix || (productType === "shoes" ? "WNF-SH" : "WNF-CL"))
      .toUpperCase()
      .replace(/-+$/, "");
    const colCode = matrixColor.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) || "CLR";
    const existingKeys = new Set(variants.map((v) => `${v.size.toLowerCase()}__${v.color.toLowerCase()}`));
    const added: VariantDraft[] = [];

    for (const sz of sizePresets) {
      const key = `${sz.toLowerCase()}__${matrixColor.trim().toLowerCase()}`;
      if (existingKeys.has(key)) continue;
      added.push({
        sku: `${prefix}-${colCode}-${sz.replace(/[^A-Z0-9]/gi, "").toUpperCase()}`,
        size: sz,
        color: matrixColor.trim() || "Black",
        color_hex: matrixHex,
        price_override: "",
        stock_quantity: matrixStock || "0",
        low_stock_threshold: "5",
        is_active: true,
      });
    }
    setVariants((prev) => [...prev.filter((v) => v.sku.trim() !== ""), ...added]);
    notify(`Generated ${added.length} ${productType === "shoes" ? "shoe" : "clothing"} variants.`);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        product_type: productType,
        department,
        category_id: categoryId || null,
        brand,
        sku_prefix: skuPrefix.trim().toUpperCase(),
        description,
        material_care: materialCare || null,
        size_guide: sizeGuide || null,
        base_price: Number(basePrice),
        compare_at_price: compareAtPrice ? Number(compareAtPrice) : null,
        discount_percent: Number(discountPercent || 0),
        is_featured: isFeatured,
        is_active: isActive,
        images: images.map((img, idx) => ({
          ...img,
          color: img.color || null,
          sort_order: idx,
        })),
        variants: variants.map((v) => ({
          id: v.id,
          sku: v.sku.trim().toUpperCase(),
          size: v.size.trim(),
          color: v.color.trim(),
          color_hex: v.color_hex,
          price_override: v.price_override ? Number(v.price_override) : null,
          stock_quantity: Math.max(0, Math.floor(Number(v.stock_quantity || 0))),
          low_stock_threshold: Math.max(0, Math.floor(Number(v.low_stock_threshold || 5))),
          is_active: v.is_active,
        })),
      };

      const url = editingId
        ? `/api/admin/products/${encodeURIComponent(editingId)}`
        : "/api/admin/products";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save product.");

      notify(editingId ? "Product updated." : "Product published to store.");
      setEditorOpen(false);
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to save product.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(p: Product) {
    if (!confirm(`Permanently delete "${p.name}" and all its variants?`)) return;
    try {
      const res = await fetch(`/api/admin/products/${encodeURIComponent(p.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      notify("Product deleted.", "info");
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not delete product.", "error");
    }
  }

  const label = productType === "shoes" ? "Shoes" : "Clothing";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-1">
            Dedicated Module
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium">{label} Management</h1>
        </div>
        <button type="button" onClick={openNew} className="btn-primary">
          <Plus className="w-4 h-4" /> Add {productType === "shoes" ? "Shoe" : "Clothing"} Product
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-[#e5e2dc] p-4 flex flex-wrap items-center gap-3">
        {(["", "men", "women", "kids"] as const).map((d) => (
          <button
            key={d || "all"}
            type="button"
            onClick={() => setDeptFilter(d)}
            className={`px-3.5 py-1.5 text-[11px] uppercase tracking-[0.14em] border transition cursor-pointer ${
              deptFilter === d
                ? "bg-[#111110] text-white border-[#111110]"
                : "bg-white text-[#2a2927] border-[#e5e2dc]"
            }`}
          >
            {d === "" ? "All" : d}
          </button>
        ))}

        <div className="relative ml-auto w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-[#6b6863] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search ${label.toLowerCase()} or SKU...`}
            className="field-input pl-8 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white border border-[#e5e2dc] overflow-x-auto">
        {loading ? (
          <p className="p-10 text-center text-sm text-[#6b6863]">Loading {label.toLowerCase()}...</p>
        ) : products.length === 0 ? (
          <div className="p-14 text-center">
            <p className="text-sm text-[#6b6863] mb-4">
              No {label.toLowerCase()} products added yet.
            </p>
            <button type="button" onClick={openNew} className="btn-primary">
              Add First {productType === "shoes" ? "Shoe" : "Garment"}
            </button>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-[#f2efe9] text-[10px] uppercase tracking-[0.14em] text-[#6b6863] text-left">
              <tr>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Department</th>
                <th className="py-3 px-4">SKU Prefix</th>
                <th className="py-3 px-4">Price</th>
                <th className="py-3 px-4">Variants</th>
                <th className="py-3 px-4">Total Stock</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e2dc]">
              {products.map((p) => {
                const imgs = (p.product_images || []).slice().sort(
                  (a, b) => Number(b.is_primary) - Number(a.is_primary)
                );
                const totalStock = (p.product_variants || []).reduce(
                  (sum, v) => sum + getVariantInventory(v).availableQuantity,
                  0
                );
                const pricing = getEffectiveUnitPrice(
                  Number(p.base_price),
                  Number(p.discount_percent)
                );
                return (
                  <tr key={p.id} className="hover:bg-[#faf9f6]">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-12 bg-[#f2efe9] border border-[#e5e2dc] overflow-hidden shrink-0">
                          {imgs[0]?.url && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={imgs[0].url} alt={p.name} className="w-full h-full object-cover" />
                          )}
                        </div>
                        <div>
                          <p className="font-medium">{p.name}</p>
                          <p className="text-[11px] text-[#6b6863]">
                            {p.categories?.name || "Uncategorized"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 uppercase text-[11px] tracking-[0.1em]">{p.department}</td>
                    <td className="py-3 px-4 font-mono text-xs">{p.sku_prefix}</td>
                    <td className="py-3 px-4">
                      <span className="font-semibold">{formatCurrency(pricing.unitPrice, settings.currency_symbol)}</span>
                      {pricing.hasDiscount && (
                        <span className="block text-[11px] text-emerald-700">
                          -{Math.round(Number(p.discount_percent))}% off
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-xs">{(p.product_variants || []).length}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-xs font-semibold ${
                          totalStock === 0
                            ? "text-rose-700"
                            : totalStock <= 5
                            ? "text-amber-700"
                            : "text-emerald-700"
                        }`}
                      >
                        {totalStock}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`text-[10px] uppercase tracking-[0.1em] px-2 py-0.5 border ${
                          p.is_active
                            ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                            : "bg-stone-100 text-stone-600 border-stone-300"
                        }`}
                      >
                        {p.is_active ? "Active" : "Draft"}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="p-1.5 text-[#111110] hover:text-[#9a7b4f] cursor-pointer"
                        title="Edit product"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(p)}
                        className="p-1.5 text-rose-700 hover:text-rose-900 cursor-pointer ml-1"
                        title="Delete product"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Add/Edit Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex justify-end">
          <form
            onSubmit={handleSave}
            className="w-full max-w-4xl bg-[#faf9f6] h-full overflow-y-auto shadow-2xl flex flex-col"
          >
            <div className="sticky top-0 z-10 bg-white border-b border-[#e5e2dc] px-6 py-4 flex items-center justify-between">
              <h2 className="font-serif text-2xl font-medium">
                {editingId ? `Edit ${label} Product` : `Add New ${label} Product`}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1.5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              {/* Basic Info */}
              <section className="bg-white border border-[#e5e2dc] p-5 space-y-4">
                <h3 className="text-xs uppercase tracking-[0.16em] font-semibold">Basic Details</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="field-label">Product Name *</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="field-input"
                      placeholder={
                        productType === "shoes"
                          ? "e.g. Classic Handstitched Leather Oxford"
                          : "e.g. Tailored Oxford Cotton Shirt"
                      }
                    />
                  </div>
                  <div>
                    <label className="field-label">Department *</label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value as Department)}
                      className="field-input"
                    >
                      <option value="men">Men</option>
                      <option value="women">Women</option>
                      <option value="kids">Kids</option>
                    </select>
                  </div>
                  <div>
                    <label className="field-label">Category</label>
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="field-input"
                    >
                      <option value="">Uncategorized</option>
                      {categories
                        .filter((c) => c.department === department)
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="field-label">SKU Prefix *</label>
                    <input
                      type="text"
                      required
                      value={skuPrefix}
                      onChange={(e) => setSkuPrefix(e.target.value.toUpperCase())}
                      className="field-input font-mono text-xs"
                      placeholder="WNF-MSH-001"
                    />
                  </div>
                  <div>
                    <label className="field-label">Brand</label>
                    <input
                      type="text"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      className="field-input"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="field-label">Description</label>
                    <textarea
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="field-input"
                    />
                  </div>
                  <div>
                    <label className="field-label">Material &amp; Care</label>
                    <textarea
                      rows={2}
                      value={materialCare}
                      onChange={(e) => setMaterialCare(e.target.value)}
                      className="field-input"
                      placeholder={
                        productType === "shoes"
                          ? "Full-grain leather upper, cushioned sole..."
                          : "100% combed cotton, gentle wash..."
                      }
                    />
                  </div>
                  <div>
                    <label className="field-label">Size &amp; Fit Guide</label>
                    <textarea
                      rows={2}
                      value={sizeGuide}
                      onChange={(e) => setSizeGuide(e.target.value)}
                      className="field-input"
                    />
                  </div>
                </div>
              </section>

              {/* Pricing */}
              <section className="bg-white border border-[#e5e2dc] p-5 space-y-4">
                <h3 className="text-xs uppercase tracking-[0.16em] font-semibold">Pricing &amp; Visibility</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="field-label">Base Price ({settings.currency_symbol}) *</label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={basePrice}
                      onChange={(e) => setBasePrice(e.target.value)}
                      className="field-input"
                    />
                  </div>
                  <div>
                    <label className="field-label">Compare At Price</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={compareAtPrice}
                      onChange={(e) => setCompareAtPrice(e.target.value)}
                      className="field-input"
                    />
                  </div>
                  <div>
                    <label className="field-label">Discount (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="95"
                      step="0.5"
                      value={discountPercent}
                      onChange={(e) => setDiscountPercent(e.target.value)}
                      className="field-input"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap gap-6 pt-1 text-xs">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                    />
                    Published on storefront
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isFeatured}
                      onChange={(e) => setIsFeatured(e.target.checked)}
                    />
                    Show in Featured Arrivals
                  </label>
                </div>
              </section>

              {/* Images */}
              <section className="bg-white border border-[#e5e2dc] p-5 space-y-4">
                <h3 className="text-xs uppercase tracking-[0.16em] font-semibold">Product Images</h3>
                <div className="flex flex-wrap gap-3 items-center">
                  <label className="btn-ghost py-2 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    {uploading ? "Uploading..." : "Upload Image"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      onChange={handleFileUpload}
                      disabled={uploading}
                      className="sr-only"
                    />
                  </label>
                  <div className="flex flex-1 min-w-[240px] gap-2">
                    <input
                      type="url"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      placeholder="Or paste HTTPS image URL..."
                      className="field-input text-xs py-2"
                    />
                    <button type="button" onClick={addImageUrl} className="btn-ghost py-2">
                      <ImagePlus className="w-3.5 h-3.5" /> Add
                    </button>
                  </div>
                </div>

                {images.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {images.map((img, idx) => (
                      <div key={`${img.url}-${idx}`} className="border border-[#e5e2dc] p-2 bg-[#faf9f6] space-y-2">
                        <div className="aspect-[3/4] bg-[#f2efe9] overflow-hidden relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={img.url} alt="" className="w-full h-full object-cover" />
                          {img.is_primary && (
                            <span className="absolute top-1 left-1 bg-[#111110] text-white text-[9px] uppercase px-1.5 py-0.5">
                              Primary
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              setImages((prev) =>
                                prev.map((x, i) => ({ ...x, is_primary: i === idx }))
                              )
                            }
                            className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                          >
                            <Check className="w-3 h-3" /> Primary
                          </button>
                          <button
                            type="button"
                            onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-rose-700 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Variants Matrix */}
              <section className="bg-white border border-[#e5e2dc] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-xs uppercase tracking-[0.16em] font-semibold">
                    {productType === "shoes" ? "Shoe Sizes, Colors & Stock" : "Sizes, Colors & Stock"}
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      setVariants((prev) => [
                        ...prev,
                        {
                          sku: "",
                          size: "",
                          color: "Black",
                          color_hex: "#111110",
                          price_override: "",
                          stock_quantity: "0",
                          low_stock_threshold: "5",
                          is_active: true,
                        },
                      ])
                    }
                    className="btn-ghost py-1.5 px-3"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Variant Row
                  </button>
                </div>

                {/* Preset matrix generator */}
                <div className="bg-[#f2efe9] p-3.5 flex flex-wrap items-end gap-3 text-xs">
                  <div>
                    <label className="field-label text-[10px]">Color Name</label>
                    <input
                      type="text"
                      value={matrixColor}
                      onChange={(e) => setMatrixColor(e.target.value)}
                      className="field-input py-1.5 text-xs w-32"
                    />
                  </div>
                  <div>
                    <label className="field-label text-[10px]">Swatch</label>
                    <input
                      type="color"
                      value={matrixHex}
                      onChange={(e) => setMatrixHex(e.target.value)}
                      className="h-8 w-12 border border-[#e5e2dc] bg-white cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="field-label text-[10px]">Default Stock</label>
                    <input
                      type="number"
                      min="0"
                      value={matrixStock}
                      onChange={(e) => setMatrixStock(e.target.value)}
                      className="field-input py-1.5 text-xs w-24"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={generatePresetVariants}
                    className="btn-secondary py-1.5 px-3 text-[10px]"
                  >
                    Generate {department} Sizes ({sizePresets.join(", ")})
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="text-[10px] uppercase tracking-[0.12em] text-[#6b6863] text-left">
                      <tr>
                        <th className="py-2 pr-2">SKU *</th>
                        <th className="py-2 pr-2">Size *</th>
                        <th className="py-2 pr-2">Color *</th>
                        <th className="py-2 pr-2">Hex</th>
                        <th className="py-2 pr-2">Stock *</th>
                        <th className="py-2 pr-2">Low Alert</th>
                        <th className="py-2 pr-2">Price Override</th>
                        <th className="py-2"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#e5e2dc]">
                      {variants.map((v, idx) => (
                        <tr key={idx}>
                          <td className="py-2 pr-2">
                            <input
                              type="text"
                              required
                              value={v.sku}
                              onChange={(e) =>
                                setVariants((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, sku: e.target.value.toUpperCase() } : row
                                  )
                                )
                              }
                              className="field-input py-1.5 px-2 text-xs font-mono min-w-[140px]"
                              placeholder="SKU-BLK-M"
                            />
                          </td>
                          <td className="py-2 pr-2">
                            <input
                              type="text"
                              required
                              value={v.size}
                              onChange={(e) =>
                                setVariants((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, size: e.target.value } : row))
                                )
                              }
                              className="field-input py-1.5 px-2 text-xs w-20"
                              placeholder={productType === "shoes" ? "42" : "L"}
                            />
                          </td>
                          <td className="py-2 pr-2">
                            <input
                              type="text"
                              required
                              value={v.color}
                              onChange={(e) =>
                                setVariants((prev) =>
                                  prev.map((row, i) => (i === idx ? { ...row, color: e.target.value } : row))
                                )
                              }
                              className="field-input py-1.5 px-2 text-xs w-28"
                            />
                          </td>
                          <td className="py-2 pr-2">
                            <input
                              type="color"
                              value={v.color_hex}
                              onChange={(e) =>
                                setVariants((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, color_hex: e.target.value } : row
                                  )
                                )
                              }
                              className="h-8 w-10 border border-[#e5e2dc] bg-white cursor-pointer"
                            />
                          </td>
                          <td className="py-2 pr-2">
                            <input
                              type="number"
                              min="0"
                              required
                              value={v.stock_quantity}
                              onChange={(e) =>
                                setVariants((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, stock_quantity: e.target.value } : row
                                  )
                                )
                              }
                              className="field-input py-1.5 px-2 text-xs w-20"
                            />
                          </td>
                          <td className="py-2 pr-2">
                            <input
                              type="number"
                              min="0"
                              value={v.low_stock_threshold}
                              onChange={(e) =>
                                setVariants((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, low_stock_threshold: e.target.value } : row
                                  )
                                )
                              }
                              className="field-input py-1.5 px-2 text-xs w-16"
                            />
                          </td>
                          <td className="py-2 pr-2">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={v.price_override}
                              onChange={(e) =>
                                setVariants((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, price_override: e.target.value } : row
                                  )
                                )
                              }
                              placeholder="Base"
                              className="field-input py-1.5 px-2 text-xs w-24"
                            />
                          </td>
                          <td className="py-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setVariants((prev) =>
                                  prev.length > 1 ? prev.filter((_, i) => i !== idx) : prev
                                )
                              }
                              className="text-rose-700 hover:text-rose-900 p-1 cursor-pointer"
                              title="Remove variant"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>

            <div className="sticky bottom-0 bg-white border-t border-[#e5e2dc] px-6 py-4 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="btn-ghost"
              >
                Cancel
              </button>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? "Saving..." : editingId ? "Save Changes" : "Publish Product"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
