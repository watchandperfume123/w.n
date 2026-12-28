"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  BarChart3,
  Boxes,
  ExternalLink,
  Footprints,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Shirt,
  ShoppingBag,
  Tag,
  Users,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useStore } from "@/components/providers/StoreProviders";

const ADMIN_NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/clothing", label: "Clothing", icon: Shirt },
  { href: "/admin/shoes", label: "Shoes", icon: Footprints },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/coupons", label: "Discounts & Coupons", icon: Tag },
  { href: "/admin/reports", label: "Reports & Analytics", icon: BarChart3 },
  { href: "/admin/settings", label: "Store Settings", icon: Settings },
];

export function AdminShell({
  children,
  adminEmail,
  adminRole,
}: {
  children: React.ReactNode;
  adminEmail: string;
  adminRole: string;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { refreshAuth } = useStore();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  async function handleSignOut() {
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
    } finally {
      await refreshAuth();
      router.push("/admin/login");
      router.refresh();
    }
  }

  const navContent = (
    <div className="flex flex-col h-full bg-[#111110] text-[#d4cfc7]">
      <div className="px-6 h-16 flex items-center justify-between border-b border-[#262522]">
        <Link href="/admin" className="font-serif text-lg tracking-[0.2em] text-white font-semibold">
          W.N. ADMIN
        </Link>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden text-white cursor-pointer"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {ADMIN_NAV.map((item) => {
          const active =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium tracking-[0.06em] transition ${
                active
                  ? "bg-[#9a7b4f] text-white"
                  : "text-[#c7c3bc] hover:bg-[#1f1e1b] hover:text-white"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" strokeWidth={1.7} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#262522] space-y-3 text-xs">
        <div className="px-2">
          <p className="text-white font-medium truncate">{adminEmail}</p>
          <p className="text-[10px] uppercase tracking-[0.14em] text-[#c9a875] mt-0.5">
            {adminRole.replace("_", " ")}
          </p>
        </div>
        <Link
          href="/"
          target="_blank"
          className="flex items-center gap-2 px-2 py-1.5 text-[#a6a29a] hover:text-white transition"
        >
          <ExternalLink className="w-3.5 h-3.5" /> View Live Store
        </Link>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex items-center gap-2 px-2 py-1.5 text-rose-300 hover:text-rose-200 transition w-full cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f6f4ef]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {navContent}
      </aside>

      {/* Mobile Sidebar */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-64 shadow-2xl">{navContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print lg:hidden h-14 bg-white border-b border-[#e5e2dc] px-4 flex items-center justify-between sticky top-0 z-30">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            className="p-1.5 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <span className="font-serif tracking-[0.18em] font-semibold">W.N. ADMIN</span>
          <Link href="/" className="text-xs underline">
            Store
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
