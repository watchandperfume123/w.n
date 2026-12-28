"use client";

import Link from "next/link";
import { MessageCircle, Mail, Phone, MapPin } from "lucide-react";
import { useStore } from "@/components/providers/StoreProviders";
import { buildWhatsAppUrl } from "@/lib/utils";

export function StoreFooter() {
  const { settings } = useStore();
  const waUrl = settings.whatsapp_number
    ? buildWhatsAppUrl(
        settings.whatsapp_number,
        `Assalam-o-Alaikum! I need assistance with ${settings.store_name}.`
      )
    : null;

  return (
    <footer className="no-print bg-[#111110] text-[#e5e2dc] mt-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10">
        <div>
          <h3 className="font-serif text-2xl tracking-[0.2em] text-white font-semibold mb-4">
            {settings.store_name}
          </h3>
          <p className="text-sm text-[#a6a29a] leading-relaxed mb-5">
            {settings.tagline || "Refined apparel and footwear for Men, Women, and Kids."}
          </p>
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] border border-[#3a3834] px-4 py-2.5 text-white hover:border-[#9a7b4f] hover:text-[#c9a875] transition"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp Concierge
            </a>
          )}
        </div>

        <div>
          <h4 className="text-[11px] uppercase tracking-[0.18em] text-[#9a7b4f] font-semibold mb-4">
            Collections
          </h4>
          <ul className="space-y-2.5 text-sm text-[#c7c3bc]">
            <li><Link href="/clothing?department=men" className="hover:text-white transition">Men&apos;s Clothing</Link></li>
            <li><Link href="/clothing?department=women" className="hover:text-white transition">Women&apos;s Clothing</Link></li>
            <li><Link href="/clothing?department=kids" className="hover:text-white transition">Kids&apos; Clothing</Link></li>
            <li><Link href="/shoes?department=men" className="hover:text-white transition">Men&apos;s Shoes</Link></li>
            <li><Link href="/shoes?department=women" className="hover:text-white transition">Women&apos;s Shoes</Link></li>
            <li><Link href="/shoes?department=kids" className="hover:text-white transition">Kids&apos; Shoes</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-[11px] uppercase tracking-[0.18em] text-[#9a7b4f] font-semibold mb-4">
            Client Care
          </h4>
          <ul className="space-y-2.5 text-sm text-[#c7c3bc]">
            <li><Link href="/track-order" className="hover:text-white transition">Track Your Order</Link></li>
            <li><Link href="/account/orders" className="hover:text-white transition">Order History</Link></li>
            <li><Link href="/wishlist" className="hover:text-white transition">Saved Wishlist</Link></li>
            <li><Link href="/cart" className="hover:text-white transition">Shopping Bag</Link></li>
            <li><Link href="/contact" className="hover:text-white transition">Contact Support</Link></li>
            <li><Link href="/admin/login" className="hover:text-white transition text-[#8d8981]">Admin Portal</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-[11px] uppercase tracking-[0.18em] text-[#9a7b4f] font-semibold mb-4">
            Contact
          </h4>
          <ul className="space-y-3 text-sm text-[#c7c3bc]">
            {settings.support_email && (
              <li className="flex items-start gap-2.5">
                <Mail className="w-4 h-4 shrink-0 mt-0.5 text-[#9a7b4f]" />
                <span>{settings.support_email}</span>
              </li>
            )}
            {settings.support_phone && (
              <li className="flex items-start gap-2.5">
                <Phone className="w-4 h-4 shrink-0 mt-0.5 text-[#9a7b4f]" />
                <span>{settings.support_phone}</span>
              </li>
            )}
            {settings.store_address && (
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-[#9a7b4f]" />
                <span>{settings.store_address}</span>
              </li>
            )}
            {!settings.support_email && !settings.support_phone && !settings.store_address && (
              <li className="text-[#8d8981]">
                Configure contact details in Admin &rarr; Store Settings.
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-[#262522]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#8d8981]">
          <p>&copy; {new Date().getFullYear()} {settings.store_name}. All rights reserved.</p>
          <p>Cash on Delivery available nationwide &bull; Secure checkout</p>
        </div>
      </div>
    </footer>
  );
}
