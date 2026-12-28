"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { useStore } from "@/components/providers/StoreProviders";
import { formatCurrency, formatShortDate } from "@/lib/utils";

interface CustomerRow {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  order_count: number;
  total_spent: number;
  last_order_at: string | null;
  created_at: string;
}

export default function AdminCustomersPage() {
  const { settings } = useStore();
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/admin/customers${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`)
      .then((r) => (r.ok ? r.json() : { customers: [] }))
      .then((d) => setCustomers(d.customers || []))
      .finally(() => setLoading(false));
  }, [q]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-1">Directory</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium">Customer Management</h1>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-[#6b6863] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, email, phone..."
            className="field-input pl-8 py-2 text-xs"
          />
        </div>
      </div>

      <div className="bg-white border border-[#e5e2dc] overflow-x-auto">
        {loading ? (
          <p className="p-10 text-center text-sm text-[#6b6863]">Loading customers...</p>
        ) : customers.length === 0 ? (
          <p className="p-12 text-center text-sm text-[#6b6863]">No registered customers yet.</p>
        ) : (
          <table className="w-full text-xs">
            <thead className="bg-[#f2efe9] text-[10px] uppercase tracking-[0.14em] text-[#6b6863] text-left">
              <tr>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Phone</th>
                <th className="py-3 px-4">Orders</th>
                <th className="py-3 px-4">Total Spend</th>
                <th className="py-3 px-4">Last Order</th>
                <th className="py-3 px-4">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e5e2dc]">
              {customers.map((c) => (
                <tr key={c.id} className="hover:bg-[#faf9f6]">
                  <td className="py-3 px-4">
                    <p className="font-medium">{c.full_name}</p>
                    <p className="text-[#6b6863]">{c.email}</p>
                  </td>
                  <td className="py-3 px-4">{c.phone || "—"}</td>
                  <td className="py-3 px-4 font-semibold">{c.order_count}</td>
                  <td className="py-3 px-4 font-semibold">
                    {formatCurrency(c.total_spent, settings.currency_symbol)}
                  </td>
                  <td className="py-3 px-4 text-[#6b6863]">{formatShortDate(c.last_order_at)}</td>
                  <td className="py-3 px-4 text-[#6b6863]">{formatShortDate(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
