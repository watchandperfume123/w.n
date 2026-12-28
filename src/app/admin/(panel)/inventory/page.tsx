"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertTriangle, History, PlusCircle, MinusCircle } from "lucide-react";
import { useStore } from "@/components/providers/StoreProviders";
import { formatDate } from "@/lib/utils";

interface InventoryRow {
  variant_id: string;
  sku: string;
  size: string;
  color: string;
  color_hex: string;
  product_name: string;
  product_type: string;
  department: string;
  stock_quantity: number;
  reserved_quantity: number;
  available_quantity: number;
  low_stock_threshold: number;
  is_low: boolean;
}

interface MovementRow {
  id: string;
  delta: number;
  balance_after: number;
  reason: string;
  created_at: string;
  product_variants: { sku: string; size: string; color: string; products: { name: string } | null } | null;
}

export default function AdminInventoryPage() {
  const { notify } = useStore();
  const [items, setItems] = useState<InventoryRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [typeFilter, setTypeFilter] = useState<"" | "clothing" | "shoes">("");
  const [lowOnly, setLowOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const [adjusting, setAdjusting] = useState<InventoryRow | null>(null);
  const [delta, setDelta] = useState("10");
  const [reason, setReason] = useState("Restock shipment");

  const load = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (typeFilter) params.set("type", typeFilter);
    if (lowOnly) params.set("lowOnly", "true");
    const res = await fetch(`/api/admin/inventory?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items || []);
      setMovements(data.movements || []);
    }
    setLoading(false);
  }, [typeFilter, lowOnly]);

  useEffect(() => {
    load();
  }, [load]);

  async function submitAdjustment(e: React.FormEvent) {
    e.preventDefault();
    if (!adjusting) return;
    const d = Number(delta);
    if (!Number.isInteger(d) || d === 0) {
      notify("Enter a non-zero whole number adjustment.", "error");
      return;
    }
    const res = await fetch("/api/admin/inventory", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ variant_id: adjusting.variant_id, delta: d, reason }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || "Could not adjust stock.", "error");
      return;
    }
    notify(`Stock updated for ${adjusting.sku}.`);
    setAdjusting(null);
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-1">
          Stock Control
        </p>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium">Inventory Management</h1>
      </div>

      <div className="bg-white border border-[#e5e2dc] p-4 flex flex-wrap items-center gap-3">
        {(["", "clothing", "shoes"] as const).map((t) => (
          <button
            key={t || "all"}
            type="button"
            onClick={() => setTypeFilter(t)}
            className={`px-3.5 py-1.5 text-[11px] uppercase tracking-[0.14em] border cursor-pointer ${
              typeFilter === t ? "bg-[#111110] text-white border-[#111110]" : "bg-white border-[#e5e2dc]"
            }`}
          >
            {t === "" ? "All Products" : t}
          </button>
        ))}

        <label className="inline-flex items-center gap-2 text-xs ml-auto cursor-pointer">
          <input type="checkbox" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> Low stock only
        </label>
      </div>

      <div className="bg-white border border-[#e5e2dc] overflow-x-auto">
        {loading ? (
          <p className="p-10 text-center text-sm text-[#6b6863]">Loading inventory...</p>
        ) : items.length === 0 ? (
          <p className="p-10 text-center text-sm text-[#6b6863]">No inventory variants found.</p>
        ) : (
          <table className="w-full text-xs">
            <thead className="bg-[#f2efe9] text-[10px] uppercase tracking-[0.14em] text-[#6b6863] text-left">
              <tr>
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Type / Dept</th>
                <th className="py-3 px-4">Variant</th>
                <th className="py-3 px-4">Physical</th>
                <th className="py-3 px-4">Reserved</th>
                <th className="py-3 px-4">Available</th>
                <th className="py-3 px-4 text-right">Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e2dc]">
              {items.map((row) => (
                <tr key={row.variant_id} className="hover:bg-[#faf9f6]">
                  <td className="py-3 px-4 font-mono font-semibold">{row.sku}</td>
                  <td className="py-3 px-4 font-medium">{row.product_name}</td>
                  <td className="py-3 px-4 uppercase text-[10px] text-[#6b6863]">
                    {row.department} &middot; {row.product_type}
                  </td>
                  <td className="py-3 px-4">
                    {row.size} / {row.color}
                  </td>
                  <td className="py-3 px-4 font-semibold">{row.stock_quantity}</td>
                  <td className="py-3 px-4 text-amber-700">{row.reserved_quantity}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`font-semibold px-2 py-0.5 border ${
                        row.available_quantity === 0
                          ? "bg-rose-50 text-rose-800 border-rose-200"
                          : row.is_low
                          ? "bg-amber-50 text-amber-800 border-amber-200"
                          : "bg-emerald-50 text-emerald-800 border-emerald-200"
                      }`}
                    >
                      {row.available_quantity}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => {
                        setAdjusting(row);
                        setDelta("5");
                        setReason("Restock shipment");
                      }}
                      className="inline-flex items-center gap-1 border border-[#e5e2dc] bg-white hover:border-[#111110] px-2.5 py-1 cursor-pointer"
                    >
                      <PlusCircle className="w-3 h-3" /> Adjust
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Audit Log */}
      <div className="bg-white border border-[#e5e2dc] p-6">
        <h2 className="text-xs uppercase tracking-[0.16em] font-semibold flex items-center gap-2 mb-4">
          <History className="w-4 h-4 text-[#9a7b4f]" /> Recent Stock Movements
        </h2>
        {movements.length === 0 ? (
          <p className="text-xs text-[#6b6863]">No stock movements logged yet.</p>
        ) : (
          <div className="divide-y divide-[#f2efe9] text-xs">
            {movements.map((m) => (
              <div key={m.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-semibold mr-2">
                    {m.product_variants?.sku || "—"}
                  </span>
                  <span className="text-[#3d3b37]">{m.reason}</span>
                </div>
                <div className="flex items-center gap-4">
                  <span
                    className={`font-semibold inline-flex items-center gap-1 ${
                      m.delta >= 0 ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {m.delta >= 0 ? <PlusCircle className="w-3 h-3" /> : <MinusCircle className="w-3 h-3" />}
                    {m.delta > 0 ? `+${m.delta}` : m.delta}
                  </span>
                  <span className="text-[#6b6863]">Bal: {m.balance_after}</span>
                  <span className="text-[#9c9890]">{formatDate(m.created_at)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Adjustment Modal */}
      {adjusting && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={submitAdjustment}
            className="bg-white border border-[#e5e2dc] p-6 w-full max-w-md space-y-4"
          >
            <h3 className="font-serif text-2xl">Adjust Stock</h3>
            <p className="text-xs text-[#6b6863]">
              {adjusting.product_name} ({adjusting.size} / {adjusting.color}) &middot; Current:{" "}
              <strong>{adjusting.stock_quantity}</strong>
            </p>
            <div>
              <label className="field-label">Delta (positive to add, negative to deduct)</label>
              <input
                type="number"
                required
                value={delta}
                onChange={(e) => setDelta(e.target.value)}
                className="field-input"
              />
            </div>
            <div>
              <label className="field-label">Audit Reason *</label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="field-input"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setAdjusting(null)} className="btn-ghost">
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Apply Adjustment
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
