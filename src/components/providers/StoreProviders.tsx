"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import type { CartClientItem, StoreSettings } from "@/lib/types";

interface ToastItem {
  id: number;
  message: string;
  tone: "success" | "error" | "info";
}

interface AuthUserSummary {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
}

interface StoreContextValue {
  settings: StoreSettings;
  user: AuthUserSummary | null;
  isAdmin: boolean;
  authLoading: boolean;
  refreshAuth: () => Promise<void>;
  cart: CartClientItem[];
  cartCount: number;
  cartSubtotal: number;
  addToCart: (item: CartClientItem) => void;
  updateQuantity: (variantId: string, quantity: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
  wishlistIds: string[];
  toggleWishlist: (productId: string) => Promise<void>;
  notify: (message: string, tone?: "success" | "error" | "info") => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);
const CART_STORAGE_KEY = "wn_fashion_cart_v1";

export function StoreProviders({
  children,
  initialSettings,
}: {
  children: React.ReactNode;
  initialSettings: StoreSettings;
}) {
  const [settings] = useState<StoreSettings>(initialSettings);
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [cart, setCart] = useState<CartClientItem[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const notify = useCallback(
    (message: string, tone: "success" | "error" | "info" = "success") => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3600);
    },
    []
  );

  // Hydrate guest/local cart once on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch {
      // Ignore storage errors
    } finally {
      setCartHydrated(true);
    }
  }, []);

  // Persist cart changes locally and sync to Supabase DB cart when signed in
  useEffect(() => {
    if (!cartHydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore
    }
    if (user) {
      fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cart.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        }),
      }).catch(() => {});
    }
  }, [cart, cartHydrated, user]);

  const refreshAuth = useCallback(async () => {
    setAuthLoading(true);
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
        setIsAdmin(Boolean(data.isAdmin));

        if (data.user) {
          // Load persisted wishlist
          const wRes = await fetch("/api/wishlist", { cache: "no-store" });
          if (wRes.ok) {
            const wData = await wRes.json();
            setWishlistIds((wData.items || []).map((i: { product_id: string }) => i.product_id));
          }
          // Merge server cart if local cart is empty
          const cRes = await fetch("/api/cart", { cache: "no-store" });
          if (cRes.ok) {
            const cData = await cRes.json();
            if (Array.isArray(cData.items) && cData.items.length > 0) {
              setCart((local) => (local.length > 0 ? local : cData.items));
            }
          }
        } else {
          setWishlistIds([]);
        }
      }
    } catch {
      setUser(null);
      setIsAdmin(false);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  const addToCart = useCallback(
    (incoming: CartClientItem) => {
      setCart((prev) => {
        const idx = prev.findIndex((i) => i.variantId === incoming.variantId);
        if (idx >= 0) {
          const next = [...prev];
          const maxQty = Math.max(incoming.maxStock || next[idx].maxStock || 1, 1);
          const mergedQty = Math.min(next[idx].quantity + incoming.quantity, maxQty, 50);
          next[idx] = { ...next[idx], ...incoming, quantity: mergedQty };
          return next;
        }
        return [...prev, { ...incoming, quantity: Math.min(incoming.quantity, Math.max(incoming.maxStock, 1)) }];
      });
      notify(`Added ${incoming.name} (${incoming.size} / ${incoming.color}) to bag`);
    },
    [notify]
  );

  const updateQuantity = useCallback((variantId: string, quantity: number) => {
    setCart((prev) =>
      quantity <= 0
        ? prev.filter((i) => i.variantId !== variantId)
        : prev.map((i) =>
            i.variantId === variantId
              ? { ...i, quantity: Math.min(Math.max(quantity, 1), Math.max(i.maxStock, 1), 50) }
              : i
          )
    );
  }, []);

  const removeFromCart = useCallback((variantId: string) => {
    setCart((prev) => prev.filter((i) => i.variantId !== variantId));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    try {
      localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // Ignore
    }
    if (user) {
      fetch("/api/cart", { method: "DELETE" }).catch(() => {});
    }
  }, [user]);

  const toggleWishlist = useCallback(
    async (productId: string) => {
      if (!user) {
        notify("Please sign in to save items to your wishlist.", "info");
        return;
      }
      const isSaved = wishlistIds.includes(productId);
      setWishlistIds((prev) =>
        isSaved ? prev.filter((id) => id !== productId) : [...prev, productId]
      );
      try {
        if (isSaved) {
          const res = await fetch(`/api/wishlist?product_id=${encodeURIComponent(productId)}`, {
            method: "DELETE",
          });
          if (!res.ok) throw new Error();
          notify("Removed from wishlist", "info");
        } else {
          const res = await fetch("/api/wishlist", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ product_id: productId }),
          });
          if (!res.ok) throw new Error();
          notify("Saved to wishlist");
        }
      } catch {
        // Revert on error
        setWishlistIds((prev) =>
          isSaved ? [...prev, productId] : prev.filter((id) => id !== productId)
        );
        notify("Could not update wishlist. Please try again.", "error");
      }
    },
    [notify, user, wishlistIds]
  );

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () =>
      Math.round(
        cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) * 100
      ) / 100,
    [cart]
  );

  const value = useMemo<StoreContextValue>(
    () => ({
      settings,
      user,
      isAdmin,
      authLoading,
      refreshAuth,
      cart,
      cartCount,
      cartSubtotal,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      wishlistIds,
      toggleWishlist,
      notify,
    }),
    [
      settings,
      user,
      isAdmin,
      authLoading,
      refreshAuth,
      cart,
      cartCount,
      cartSubtotal,
      addToCart,
      updateQuantity,
      removeFromCart,
      clearCart,
      wishlistIds,
      toggleWishlist,
      notify,
    ]
  );

  return (
    <StoreContext.Provider value={value}>
      {children}
      {/* Toast Notifications */}
      <div className="no-print fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 text-xs border shadow-lg transition-all ${
              t.tone === "error"
                ? "bg-rose-950 text-white border-rose-800"
                : t.tone === "info"
                ? "bg-[#2a2927] text-white border-[#44423e]"
                : "bg-[#111110] text-white border-[#2a2927]"
            }`}
          >
            {t.tone === "error" ? (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-300 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#c9a875] mt-0.5" />
            )}
            <span className="flex-1 leading-relaxed">{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              aria-label="Dismiss notification"
              className="opacity-70 hover:opacity-100 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProviders");
  return ctx;
}
