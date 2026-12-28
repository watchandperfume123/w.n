import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type {
  InventoryRecord,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductVariant,
} from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(amount: number, symbol = "Rs."): string {
  const safe = Number.isFinite(Number(amount)) ? Number(amount) : 0;
  return `${symbol} ${safe.toLocaleString("en-PK", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function getVariantInventory(variant: ProductVariant): {
  stockQuantity: number;
  reservedQuantity: number;
  availableQuantity: number;
  lowStockThreshold: number;
} {
  const raw = variant.inventory as InventoryRecord | InventoryRecord[] | null | undefined;
  const inv = Array.isArray(raw) ? raw[0] : raw;
  const stockQuantity = Number(inv?.stock_quantity ?? 0);
  const reservedQuantity = Number(inv?.reserved_quantity ?? 0);
  const lowStockThreshold = Number(inv?.low_stock_threshold ?? 5);
  return {
    stockQuantity,
    reservedQuantity,
    availableQuantity: Math.max(stockQuantity - reservedQuantity, 0),
    lowStockThreshold,
  };
}

export function getEffectiveUnitPrice(
  basePrice: number,
  discountPercent: number,
  priceOverride?: number | null
): { unitPrice: number; originalPrice: number; hasDiscount: boolean } {
  const original = Number(priceOverride ?? basePrice ?? 0);
  const pct = Math.max(0, Math.min(95, Number(discountPercent ?? 0)));
  const discounted = pct > 0 ? Math.round(original * (1 - pct / 100) * 100) / 100 : original;
  return {
    unitPrice: discounted,
    originalPrice: original,
    hasDiscount: pct > 0 && discounted < original,
  };
}

export function buildWhatsAppUrl(phone: string, message: string): string | null {
  const digits = phone.replace(/[^\d]/g, "");
  if (!digits) return null;
  const normalized = digits.startsWith("0") ? `92${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-PK", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatShortDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-PK", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const ORDER_STATUSES: OrderStatus[] = [
  "New",
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
  "Returned",
];

export const ACTIVE_ORDER_FLOW: OrderStatus[] = [
  "New",
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered",
];

export const ORDER_STATUS_STYLES: Record<OrderStatus, string> = {
  New: "bg-sky-50 text-sky-800 border-sky-200",
  Confirmed: "bg-indigo-50 text-indigo-800 border-indigo-200",
  Processing: "bg-amber-50 text-amber-800 border-amber-200",
  Shipped: "bg-violet-50 text-violet-800 border-violet-200",
  Delivered: "bg-emerald-50 text-emerald-800 border-emerald-200",
  Cancelled: "bg-rose-50 text-rose-800 border-rose-200",
  Returned: "bg-stone-100 text-stone-700 border-stone-300",
};

export const PAYMENT_STATUS_STYLES: Record<PaymentStatus, string> = {
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  awaiting_verification: "bg-sky-50 text-sky-800 border-sky-200",
  paid: "bg-emerald-50 text-emerald-800 border-emerald-200",
  failed: "bg-rose-50 text-rose-800 border-rose-200",
  refunded: "bg-stone-100 text-stone-700 border-stone-300",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cod: "Cash on Delivery",
  safepay: "Safepay (Card / Wallet)",
  jazzcash: "JazzCash",
  easypaisa: "EasyPaisa",
};

export const CLOTHING_SIZE_PRESETS: Record<"men" | "women" | "kids", string[]> = {
  men: ["XS", "S", "M", "L", "XL", "XXL"],
  women: ["XS", "S", "M", "L", "XL", "Unstitched"],
  kids: ["2-3Y", "4-5Y", "6-7Y", "8-9Y", "10-11Y", "12-13Y"],
};

export const SHOE_SIZE_PRESETS: Record<"men" | "women" | "kids", string[]> = {
  men: ["39", "40", "41", "42", "43", "44", "45"],
  women: ["36", "37", "38", "39", "40", "41"],
  kids: ["24", "26", "28", "30", "32", "34", "35"],
};

export const PAKISTAN_PROVINCES = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad Capital Territory",
  "Gilgit-Baltistan",
  "Azad Jammu & Kashmir",
];

export function extractDatabaseError(error: unknown, fallback = "Operation failed"): string {
  const msg =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
      ? String((error as { message: unknown }).message)
      : fallback;

  // Strip Postgres custom error prefixes like INSUFFICIENT_STOCK:
  const cleaned = msg.replace(/^[A-Z_]{3,}:\s*/, "");
  return cleaned || fallback;
}
