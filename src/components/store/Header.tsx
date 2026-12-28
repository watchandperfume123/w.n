"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Heart,
  Menu,
  Search,
  ShoppingBag,
  User,
  X,
  PackageSearch,
} from "lucide-react";
import { useStore } from "@/components/providers/StoreProviders";

const NAV_LINKS = [
  { href: "/shop", label: "All" },
  { href: "/clothing?department=men", label: "Men" },
  { href: "/clothing?department=women", label: "Women" },
  { href: "/clothing?department=kids", label: "Kids" },
  { href: "/clothing", label: "Clothing" },
  { href: "/shoes", label: "Shoes" },
];

export function StoreHeader() {
  const { settings, cartCount, wishlistIds, user, isAdmin } = useStore();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = searchTerm.trim();
    setSearchOpen(false);
    setMenuOpen(false);
    router.push(q ? `/shop?q=${encodeURIComponent(q)}` : "/shop");
  }

  return (
    <header className="no-print sticky top-0 z-40 bg-[#faf9f6]/95 backdrop-blur-md border-b border-[#e5e2dc]">
      {settings.announcement_text && (
        <div className="bg-[#111110] text-[#faf9f6] text-center text-[11px] tracking-[0.14em] uppercase py-2 px-4">
          {settings.announcement_text}
        </div>
      )}

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 lg:h-20 gap-4">
          {/* Mobile menu button */}
          <div className="flex items-center gap-3 lg:hidden">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation menu"
              className="p-1.5 text-[#111110] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Toggle search"
              className="p-1.5 text-[#111110] cursor-pointer"
            >
              <Search className="w-4.5 h-4.5" />
            </button>
          </div>

          {/* Brand wordmark */}
          <Link
            href="/"
            className="font-serif text-xl sm:text-2xl font-semibold tracking-[0.2em] text-[#111110] whitespace-nowrap"
          >
            {settings.store_name || "W.N. FASHION"}
          </Link>

          {/* Desktop nav */}
          <nav className="hidden lg:flex items-center gap-8" aria-label="Main navigation">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="text-[11px] font-medium uppercase tracking-[0.16em] text-[#2a2927] hover:text-[#9a7b4f] transition"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          {/* Utility actions */}
          <div className="flex items-center gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search catalog"
              className="hidden lg:inline-flex p-1.5 text-[#111110] hover:text-[#9a7b4f] transition cursor-pointer"
            >
              <Search className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </button>

            <Link
              href="/track-order"
              title="Track Order"
              className="hidden sm:inline-flex p-1.5 text-[#111110] hover:text-[#9a7b4f] transition"
            >
              <PackageSearch className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </Link>

            <Link
              href="/wishlist"
              title="Wishlist"
              className="relative p-1.5 text-[#111110] hover:text-[#9a7b4f] transition"
            >
              <Heart className="w-[18px] h-[18px]" strokeWidth={1.6} />
              {wishlistIds.length > 0 && (
                <span className="absolute -top-0.5 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#9a7b4f] text-white text-[10px] font-semibold flex items-center justify-center">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            <Link
              href={user ? "/account" : "/login"}
              title={user ? "My Account" : "Sign In"}
              className="p-1.5 text-[#111110] hover:text-[#9a7b4f] transition"
            >
              <User className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </Link>

            <Link
              href="/cart"
              title="Shopping Bag"
              className="relative p-1.5 text-[#111110] hover:text-[#9a7b4f] transition"
            >
              <ShoppingBag className="w-[18px] h-[18px]" strokeWidth={1.6} />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[#111110] text-white text-[10px] font-semibold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </Link>

            {isAdmin && (
              <Link
                href="/admin"
                className="hidden xl:inline-flex text-[10px] uppercase tracking-[0.15em] border border-[#9a7b4f] text-[#7d613a] px-2.5 py-1 hover:bg-[#9a7b4f] hover:text-white transition"
              >
                Admin
              </Link>
            )}
          </div>
        </div>

        {/* Expandable Search Bar */}
        {searchOpen && (
          <form onSubmit={handleSearchSubmit} className="pb-4 pt-1 border-t border-[#e5e2dc]">
            <div className="flex items-center gap-2 max-w-2xl mx-auto">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#6b6863] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  autoFocus
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search shirts, kurta, sneakers, loafers, SKU..."
                  className="field-input pl-10"
                />
              </div>
              <button type="submit" className="btn-primary py-2.5 px-5">
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-2.5 border border-[#e5e2dc] bg-white text-[#6b6863] hover:text-[#111110] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Mobile Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute left-0 top-0 bottom-0 w-72 bg-[#faf9f6] shadow-2xl flex flex-col">
            <div className="flex items-center justify-between px-5 h-16 border-b border-[#e5e2dc]">
              <span className="font-serif text-lg tracking-[0.18em] font-semibold">
                {settings.store_name}
              </span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close menu"
                className="p-1.5 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex flex-col p-5 gap-1 flex-1 overflow-y-auto">
              {NAV_LINKS.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="py-3 border-b border-[#e5e2dc] text-xs uppercase tracking-[0.16em] font-medium text-[#111110]"
                >
                  {link.label}
                </Link>
              ))}
              <Link
                href="/track-order"
                onClick={() => setMenuOpen(false)}
                className="py-3 border-b border-[#e5e2dc] text-xs uppercase tracking-[0.16em] text-[#6b6863]"
              >
                Track Order
              </Link>
              <Link
                href="/contact"
                onClick={() => setMenuOpen(false)}
                className="py-3 border-b border-[#e5e2dc] text-xs uppercase tracking-[0.16em] text-[#6b6863]"
              >
                Contact & WhatsApp
              </Link>
              <Link
                href={user ? "/account" : "/login"}
                onClick={() => setMenuOpen(false)}
                className="py-3 border-b border-[#e5e2dc] text-xs uppercase tracking-[0.16em] text-[#6b6863]"
              >
                {user ? "My Account" : "Sign In / Register"}
              </Link>
              {isAdmin && (
                <Link
                  href="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="mt-4 btn-primary text-center"
                >
                  Admin Dashboard
                </Link>
              )}
            </nav>
          </div>
        </div>
      )}
    </header>
  );
}
