"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { useStore } from "@/components/providers/StoreProviders";
import { formatCurrency } from "@/lib/utils";

interface ReportData {
  days: number;
  summary: {
    grossRevenue: number;
    totalOrders: number;
    avgOrderValue: number;
    clothingRevenue: number;
    shoesRevenue: number;
  };
  deptRevenue: { name: string; value: number }[];
  typeRevenue: { name: string; value: number }[];
  topProducts: { name: string; type: string; units: number; revenue: number }[];
}

export default function AdminReportsPage() {
  const { settings } = useStore();
  const [days, setDays] = useState(30);
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/admin/reports?days=${days}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setReport(d))
      .finally(() => setLoading(false));
  }, [days]);

  function exportCsv() {
    if (!report) return;
    const rows = [
      ["Product Name", "Type", "Units Sold", "Revenue"],
      ...report.topProducts.map((p) => [p.name, p.type, String(p.units), String(p.revenue)]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wn-fashion-report-${days}d.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-1">Analytics</p>
          <h1 className="font-serif text-3xl sm:text-4xl font-medium">Reports &amp; Analytics</h1>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="field-input py-2 text-xs w-36"
          >
            <option value={7}>Last 7 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
            <option value={365}>Last 365 Days</option>
          </select>
          <button type="button" onClick={exportCsv} disabled={!report} className="btn-ghost py-2">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      {loading || !report ? (
        <p className="p-10 text-sm text-[#6b6863]">Building analytics...</p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: "Revenue", value: formatCurrency(report.summary.grossRevenue, settings.currency_symbol) },
              { label: "Orders", value: report.summary.totalOrders },
              { label: "Avg Order Value", value: formatCurrency(report.summary.avgOrderValue, settings.currency_symbol) },
              { label: "Clothing Sales", value: formatCurrency(report.summary.clothingRevenue, settings.currency_symbol) },
              { label: "Shoes Sales", value: formatCurrency(report.summary.shoesRevenue, settings.currency_symbol) },
            ].map((k) => (
              <div key={k.label} className="bg-white border border-[#e5e2dc] p-5">
                <p className="text-[10px] uppercase tracking-[0.14em] text-[#6b6863] mb-2">{k.label}</p>
                <p className="text-xl font-semibold">{k.value}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-[#e5e2dc] p-6">
              <h2 className="text-xs uppercase tracking-[0.16em] font-semibold mb-4">
                Revenue by Department
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.deptRevenue}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ece8e0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#111110" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-[#e5e2dc] p-6">
              <h2 className="text-xs uppercase tracking-[0.16em] font-semibold mb-4">
                Clothing vs Footwear
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={report.typeRevenue}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ece8e0" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#9a7b4f" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#e5e2dc] overflow-x-auto">
            <div className="p-5 border-b border-[#e5e2dc]">
              <h2 className="text-xs uppercase tracking-[0.16em] font-semibold">Top-Selling Products</h2>
            </div>
            {report.topProducts.length === 0 ? (
              <p className="p-10 text-center text-sm text-[#6b6863]">No completed sales in this window yet.</p>
            ) : (
              <table className="w-full text-xs">
                <thead className="bg-[#f2efe9] text-[10px] uppercase tracking-[0.12em] text-[#6b6863] text-left">
                  <tr>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4 text-right">Units Sold</th>
                    <th className="py-3 px-4 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e5e2dc]">
                  {report.topProducts.map((p) => (
                    <tr key={`${p.name}-${p.type}`}>
                      <td className="py-3 px-4 font-medium">{p.name}</td>
                      <td className="py-3 px-4 uppercase">{p.type}</td>
                      <td className="py-3 px-4 text-right">{p.units}</td>
                      <td className="py-3 px-4 text-right font-semibold">
                        {formatCurrency(p.revenue, settings.currency_symbol)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
