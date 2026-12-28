"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import type { Coupon } from "@/lib/types";
import { useStore } from "@/components/providers/StoreProviders";
import { formatCurrency, formatShortDate } from "@/lib/utils";

export default function AdminCouponsPage() {
  const { settings, notify } = useStore();
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [code, setCode] = useState("");
  const [description, setDescription] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrder, setMinOrder] = useState("0");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [appliesTo, setAppliesTo] = useState<"" | "clothing" | "shoes">("");
  const [usageLimit, setUsageLimit] = useState("");
  const [expiresAt, setExpiresAt] = useState("");

  async function load() {
    const res = await fetch("/api/admin/coupons");
    if (res.ok) {
      const data = await res.json();
      setCoupons(data.coupons || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code,
        description,
        discount_type: discountType,
        discount_value: Number(discountValue),
        min_order_amount: Number(minOrder || 0),
        max_discount_amount: maxDiscount ? Number(maxDiscount) : null,
        applies_to_type: appliesTo || null,
        usage_limit: usageLimit ? Number(usageLimit) : null,
        expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
        is_active: true,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Could not create coupon.", "error");
      return;
    }
    notify(`Coupon ${data.coupon.code} created.`);
    setCode("");
    setDescription("");
    await load();
  }

  async function toggleActive(c: Coupon) {
    await fetch("/api/admin/coupons", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: c.id, is_active: !c.is_active }),
    });
    await load();
  }

  async function remove(id: string) {
    if (!confirm("Delete this coupon?")) return;
    await fetch(`/api/admin/coupons?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-1">Promotions</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium">Discounts &amp; Coupons</h1>
      </div>

      <form onSubmit={handleCreate} className="bg-white border border-[#e5e2dc] p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="field-label">Code *</label>
          <input required value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="SAVE10" className="field-input font-mono text-xs" />
        </div>
        <div>
          <label className="field-label">Type</label>
          <select value={discountType} onChange={(e) => setDiscountType(e.target.value as "percentage" | "fixed")} className="field-input text-xs">
            <option value="percentage">Percentage (%)</option>
            <option value="fixed">Fixed Amount</option>
          </select>
        </div>
        <div>
          <label className="field-label">Value *</label>
          <input type="number" min="1" required value={discountValue} onChange={(e) => setDiscountValue(e.target.value)} className="field-input text-xs" />
        </div>
        <div>
          <label className="field-label">Min Order ({settings.currency_symbol})</label>
          <input type="number" min="0" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} className="field-input text-xs" />
        </div>
        <div>
          <label className="field-label">Max Discount Cap</label>
          <input type="number" min="0" value={maxDiscount} onChange={(e) => setMaxDiscount(e.target.value)} placeholder="Optional" className="field-input text-xs" />
        </div>
        <div>
          <label className="field-label">Applies To</label>
          <select value={appliesTo} onChange={(e) => setAppliesTo(e.target.value as "" | "clothing" | "shoes")} className="field-input text-xs">
            <option value="">All Products</option>
            <option value="clothing">Clothing Only</option>
            <option value="shoes">Shoes Only</option>
          </select>
        </div>
        <div>
          <label className="field-label">Usage Limit</label>
          <input type="number" min="1" value={usageLimit} onChange={(e) => setUsageLimit(e.target.value)} placeholder="Unlimited" className="field-input text-xs" />
        </div>
        <div>
          <label className="field-label">Expires On</label>
          <input type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} className="field-input text-xs" />
        </div>
        <div className="sm:col-span-2 lg:col-span-3">
          <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (optional)" className="field-input text-xs" />
        </div>
        <button type="submit" className="btn-primary py-2.5">
          <Plus className="w-4 h-4" /> Create Coupon
        </button>
      </form>

      <div className="bg-white border border-[#e5e2dc] overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#f2efe9] text-[10px] uppercase tracking-[0.14em] text-[#6b6863] text-left">
            <tr>
              <th className="py-3 px-4">Code</th>
              <th className="py-3 px-4">Discount</th>
              <th className="py-3 px-4">Scope</th>
              <th className="py-3 px-4">Used</th>
              <th className="py-3 px-4">Expires</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e5e2dc]">
            {coupons.map((c) => (
              <tr key={c.id}>
                <td className="py-3 px-4 font-mono font-semibold">{c.code}</td>
                <td className="py-3 px-4">
                  {c.discount_type === "percentage"
                    ? `${c.discount_value}%`
                    : formatCurrency(c.discount_value, settings.currency_symbol)}
                </td>
                <td className="py-3 px-4 capitalize">{c.applies_to_type || "All"}</td>
                <td className="py-3 px-4">
                  {c.used_count} / {c.usage_limit ?? "∞"}
                </td>
                <td className="py-3 px-4 text-[#6b6863]">{formatShortDate(c.expires_at)}</td>
                <td className="py-3 px-4">
                  <button
                    type="button"
                    onClick={() => toggleActive(c)}
                    className={`px-2 py-0.5 border text-[10px] uppercase cursor-pointer ${
                      c.is_active
                        ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                        : "bg-stone-100 text-stone-600 border-stone-300"
                    }`}
                  >
                    {c.is_active ? "Active" : "Paused"}
                  </button>
                </td>
                <td className="py-3 px-4 text-right">
                  <button type="button" onClick={() => remove(c.id)} className="text-rose-700 p-1 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
