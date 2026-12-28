"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Mail } from "lucide-react";
import type { StoreSettings } from "@/lib/types";
import { useStore } from "@/components/providers/StoreProviders";
import { formatDate } from "@/lib/utils";

interface ProviderStatus {
  provider: string;
  configured: boolean;
  environment: string;
  missingEnv: string[];
}

interface ContactMsg {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  created_at: string;
}

export default function AdminSettingsPage() {
  const { notify } = useStore();
  const [form, setForm] = useState<StoreSettings | null>(null);
  const [integrations, setIntegrations] = useState<{
    emailConfigured: boolean;
    safepay: ProviderStatus;
    jazzcash: ProviderStatus;
    easypaisa: ProviderStatus;
  } | null>(null);
  const [messages, setMessages] = useState<ContactMsg[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/settings")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.settings) setForm(d.settings);
        if (d?.integrations) setIntegrations(d.integrations);
        if (d?.messages) setMessages(d.messages);
      });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          default_shipping_fee: Number(form.default_shipping_fee),
          free_shipping_threshold: Number(form.free_shipping_threshold),
          tax_percent: Number(form.tax_percent),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setForm(data.settings);
      notify("Store settings saved.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not save settings.", "error");
    } finally {
      setSaving(false);
    }
  }

  if (!form) return <p className="p-10 text-sm text-[#6b6863]">Loading settings...</p>;

  return (
    <div className="space-y-8">
      <div>
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-1">Configuration</p>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium">Store Settings</h1>
      </div>

      <form onSubmit={handleSave} className="bg-white border border-[#e5e2dc] p-6 space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="field-label">Store Name</label>
            <input required value={form.store_name} onChange={(e) => setForm({ ...form, store_name: e.target.value })} className="field-input" />
          </div>
          <div>
            <label className="field-label">Tagline</label>
            <input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="field-input" />
          </div>
          <div>
            <label className="field-label">Support Email</label>
            <input type="email" value={form.support_email} onChange={(e) => setForm({ ...form, support_email: e.target.value })} className="field-input" />
          </div>
          <div>
            <label className="field-label">Support Phone</label>
            <input value={form.support_phone} onChange={(e) => setForm({ ...form, support_phone: e.target.value })} className="field-input" />
          </div>
          <div>
            <label className="field-label">WhatsApp Number (with country code, e.g. 923001234567)</label>
            <input value={form.whatsapp_number} onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })} className="field-input" />
          </div>
          <div>
            <label className="field-label">Top Announcement Bar</label>
            <input value={form.announcement_text} onChange={(e) => setForm({ ...form, announcement_text: e.target.value })} placeholder="Optional promo banner" className="field-input" />
          </div>
          <div className="sm:col-span-2">
            <label className="field-label">Store Address</label>
            <input value={form.store_address} onChange={(e) => setForm({ ...form, store_address: e.target.value })} className="field-input" />
          </div>
          <div>
            <label className="field-label">Default Shipping Fee ({form.currency_symbol})</label>
            <input type="number" min="0" value={form.default_shipping_fee} onChange={(e) => setForm({ ...form, default_shipping_fee: Number(e.target.value) })} className="field-input" />
          </div>
          <div>
            <label className="field-label">Free Shipping Threshold (0 = off)</label>
            <input type="number" min="0" value={form.free_shipping_threshold} onChange={(e) => setForm({ ...form, free_shipping_threshold: Number(e.target.value) })} className="field-input" />
          </div>
          <div>
            <label className="field-label">Tax (%)</label>
            <input type="number" min="0" max="50" step="0.5" value={form.tax_percent} onChange={(e) => setForm({ ...form, tax_percent: Number(e.target.value) })} className="field-input" />
          </div>
          <div>
            <label className="field-label">Preferred Online Payment Provider</label>
            <select
              value={form.payment_provider}
              onChange={(e) =>
                setForm({
                  ...form,
                  payment_provider: e.target.value as "safepay" | "jazzcash" | "easypaisa",
                })
              }
              className="field-input"
            >
              <option value="safepay">Safepay (Cards &amp; Wallets)</option>
              <option value="jazzcash">JazzCash</option>
              <option value="easypaisa">EasyPaisa</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 text-sm border-t border-[#e5e2dc] pt-4">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.cod_enabled} onChange={(e) => setForm({ ...form, cod_enabled: e.target.checked })} />
            Enable Cash on Delivery (COD)
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={form.online_payment_enabled} onChange={(e) => setForm({ ...form, online_payment_enabled: e.target.checked })} />
            Enable Online Payment Option
          </label>
        </div>

        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? "Saving..." : "Save Store Settings"}
        </button>
      </form>

      {/* Integration Status */}
      {integrations && (
        <div className="bg-white border border-[#e5e2dc] p-6 space-y-4">
          <h2 className="text-xs uppercase tracking-[0.16em] font-semibold">
            External Integrations Status (Environment Variables)
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            <div className="border border-[#e5e2dc] p-4 space-y-1">
              <div className="flex items-center gap-2 font-semibold">
                {integrations.emailConfigured ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-600" />
                )}
                Resend Email
              </div>
              <p className="text-[#6b6863]">
                {integrations.emailConfigured ? "Configured & active" : "Set RESEND_API_KEY & EMAIL_FROM"}
              </p>
            </div>
            {[integrations.safepay, integrations.jazzcash, integrations.easypaisa].map((p) => (
              <div key={p.provider} className="border border-[#e5e2dc] p-4 space-y-1">
                <div className="flex items-center gap-2 font-semibold uppercase">
                  {p.configured ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-600" />
                  )}
                  {p.provider}
                </div>
                <p className="text-[#6b6863]">
                  {p.configured
                    ? `Ready (${p.environment})`
                    : `Missing: ${p.missingEnv.join(", ")}`}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Contact Messages Inbox */}
      <div className="bg-white border border-[#e5e2dc] p-6 space-y-4">
        <h2 className="text-xs uppercase tracking-[0.16em] font-semibold flex items-center gap-2">
          <Mail className="w-4 h-4 text-[#9a7b4f]" /> Customer Messages ({messages.length})
        </h2>
        {messages.length === 0 ? (
          <p className="text-sm text-[#6b6863]">No contact inquiries yet.</p>
        ) : (
          <div className="divide-y divide-[#e5e2dc]">
            {messages.map((m) => (
              <div key={m.id} className="py-4 text-sm space-y-1">
                <div className="flex flex-wrap justify-between gap-2">
                  <p className="font-semibold">{m.subject}</p>
                  <span className="text-xs text-[#6b6863]">{formatDate(m.created_at)}</span>
                </div>
                <p className="text-xs text-[#6b6863]">
                  {m.name} &middot; {m.email} {m.phone ? `· ${m.phone}` : ""}
                </p>
                <p className="text-[#3d3b37] whitespace-pre-line pt-1">{m.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
