"use client";

import { useState } from "react";
import { Mail, MapPin, MessageCircle, Phone, CheckCircle2 } from "lucide-react";
import { useStore } from "@/components/providers/StoreProviders";
import { buildWhatsAppUrl } from "@/lib/utils";

export default function ContactPage() {
  const { settings, notify } = useStore();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const waUrl = settings.whatsapp_number
    ? buildWhatsAppUrl(
        settings.whatsapp_number,
        `Assalam-o-Alaikum! I am contacting ${settings.store_name} support.`
      )
    : null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send message.");
      setSubmitted(true);
      setName("");
      setEmail("");
      setPhone("");
      setSubject("");
      setMessage("");
      notify("Message sent successfully.");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to send message.", "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
      <div className="mb-12">
        <p className="text-[11px] uppercase tracking-[0.2em] text-[#9a7b4f] mb-2">
          Client Concierge
        </p>
        <h1 className="font-serif text-4xl sm:text-5xl font-medium">Contact &amp; WhatsApp Support</h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#e5e2dc] p-7 space-y-5">
            <h2 className="text-xs uppercase tracking-[0.16em] font-semibold">Direct Support</h2>
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-primary w-full bg-[#15803d] hover:bg-[#166534]"
              >
                <MessageCircle className="w-4 h-4" /> Chat on WhatsApp
              </a>
            )}
            <div className="space-y-4 text-sm text-[#3d3b37] pt-2">
              {settings.support_phone && (
                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#9a7b4f] mt-1 shrink-0" />
                  <div>
                    <p className="field-label mb-0.5">Phone</p>
                    <p>{settings.support_phone}</p>
                  </div>
                </div>
              )}
              {settings.support_email && (
                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-[#9a7b4f] mt-1 shrink-0" />
                  <div>
                    <p className="field-label mb-0.5">Email</p>
                    <p>{settings.support_email}</p>
                  </div>
                </div>
              )}
              {settings.store_address && (
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#9a7b4f] mt-1 shrink-0" />
                  <div>
                    <p className="field-label mb-0.5">Studio / Store</p>
                    <p>{settings.store_address}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          {submitted ? (
            <div className="bg-white border border-[#e5e2dc] p-12 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto mb-3" />
              <h2 className="font-serif text-3xl mb-2">Message Received</h2>
              <p className="text-sm text-[#6b6863] mb-6">
                Our support team has saved your inquiry and will reply shortly.
              </p>
              <button type="button" onClick={() => setSubmitted(false)} className="btn-secondary">
                Send Another Message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="bg-white border border-[#e5e2dc] p-7 space-y-4">
              <h2 className="text-xs uppercase tracking-[0.16em] font-semibold mb-2">
                Send an Inquiry
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="field-label">Name *</label>
                  <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="field-input" />
                </div>
                <div>
                  <label className="field-label">Email *</label>
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="field-input" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="field-label">Phone / WhatsApp</label>
                  <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="field-input" />
                </div>
                <div>
                  <label className="field-label">Subject *</label>
                  <input type="text" required value={subject} onChange={(e) => setSubject(e.target.value)} className="field-input" />
                </div>
              </div>
              <div>
                <label className="field-label">Message *</label>
                <textarea required minLength={10} rows={5} value={message} onChange={(e) => setMessage(e.target.value)} className="field-input" />
              </div>
              <button type="submit" disabled={submitting} className="btn-primary w-full py-3.5">
                {submitting ? "Sending..." : "Send Message"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
