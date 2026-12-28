"use client";

import { MessageCircle } from "lucide-react";
import { useStore } from "@/components/providers/StoreProviders";
import { buildWhatsAppUrl } from "@/lib/utils";

export function WhatsAppFloatingButton() {
  const { settings } = useStore();
  if (!settings.whatsapp_number) return null;
  const href = buildWhatsAppUrl(
    settings.whatsapp_number,
    `Hello ${settings.store_name}, I have a question about a product or order.`
  );
  if (!href) return null;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      className="no-print fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#15803d] text-white px-4 py-3 text-xs font-medium shadow-lg hover:bg-[#166534] transition"
    >
      <MessageCircle className="w-4 h-4" />
      <span className="hidden sm:inline">WhatsApp Support</span>
    </a>
  );
}
