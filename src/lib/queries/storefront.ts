import "server-only";
import { isSupabaseConfigured, getDefaultStoreName, getDefaultWhatsAppNumber } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Category, Department, Product, ProductType, Review, StoreSettings } from "@/lib/types";

export const FALLBACK_STORE_SETTINGS: StoreSettings = {
  id: 1,
  store_name: getDefaultStoreName(),
  tagline: "Modern Apparel & Footwear for Men, Women & Kids",
  support_email: "",
  support_phone: "",
  whatsapp_number: getDefaultWhatsAppNumber(),
  store_address: "",
  currency_code: "PKR",
  currency_symbol: "Rs.",
  default_shipping_fee: 250,
  free_shipping_threshold: 5000,
  tax_percent: 0,
  cod_enabled: true,
  online_payment_enabled: false,
  payment_provider: "safepay",
  announcement_text: "",
};

const PRODUCT_SELECT = `
  id, name, slug, product_type, department, category_id, brand, sku_prefix,
  description, material_care, size_guide, base_price, compare_at_price, discount_percent,
  is_featured, is_active, metadata, created_at, updated_at,
  categories ( id, name, slug, department, product_type ),
  product_images ( id, product_id, url, alt_text, color, is_primary, sort_order ),
  product_variants (
    id, product_id, sku, size, color, color_hex, price_override,
    compare_at_price_override, weight_grams, is_active,
    inventory ( id, variant_id, stock_quantity, reserved_quantity, low_stock_threshold, updated_at )
  )
`;

export async function getPublicStoreSettings(): Promise<StoreSettings> {
  if (!isSupabaseConfigured()) return FALLBACK_STORE_SETTINGS;
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("store_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (error || !data) return FALLBACK_STORE_SETTINGS;
    return data as StoreSettings;
  } catch {
    return FALLBACK_STORE_SETTINGS;
  }
}

export async function getActiveCategories(filters?: {
  department?: Department;
  productType?: ProductType;
}): Promise<Category[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const supabase = await createServerSupabaseClient();
    let query = supabase
      .from("categories")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true });

    if (filters?.department) query = query.eq("department", filters.department);
    if (filters?.productType) query = query.eq("product_type", filters.productType);

    const { data, error } = await query;
    if (error || !data) return [];
    return data as Category[];
  } catch {
    return [];
  }
}

export interface ProductQueryParams {
  productType?: ProductType;
  department?: Department;
  categorySlug?: string;
  search?: string;
  size?: string;
  color?: string;
  minPrice?: number;
  maxPrice?: number;
  featured?: boolean;
  sort?: "newest" | "price_asc" | "price_desc" | "featured";
  limit?: number;
  offset?: number;
}

export async function queryStorefrontProducts(params: ProductQueryParams = {}): Promise<{
  products: Product[];
  total: number;
  configured: boolean;
}> {
  if (!isSupabaseConfigured()) {
    return { products: [], total: 0, configured: false };
  }

  try {
    const supabase = await createServerSupabaseClient();
    let categoryId: string | undefined;

    if (params.categorySlug) {
      const { data: cat } = await supabase
        .from("categories")
        .select("id")
        .eq("slug", params.categorySlug)
        .eq("is_active", true)
        .maybeSingle();
      if (!cat) return { products: [], total: 0, configured: true };
      categoryId = cat.id;
    }

    let query = supabase
      .from("products")
      .select(PRODUCT_SELECT, { count: "exact" })
      .eq("is_active", true);

    if (params.productType) query = query.eq("product_type", params.productType);
    if (params.department) query = query.eq("department", params.department);
    if (categoryId) query = query.eq("category_id", categoryId);
    if (params.featured) query = query.eq("is_featured", true);
    if (params.search && params.search.trim()) {
      const term = params.search.trim().replace(/[,%()]/g, "");
      query = query.or(
        `name.ilike.%${term}%,description.ilike.%${term}%,sku_prefix.ilike.%${term}%,brand.ilike.%${term}%`
      );
    }
    if (typeof params.minPrice === "number") query = query.gte("base_price", params.minPrice);
    if (typeof params.maxPrice === "number") query = query.lte("base_price", params.maxPrice);

    switch (params.sort) {
      case "price_asc":
        query = query.order("base_price", { ascending: true });
        break;
      case "price_desc":
        query = query.order("base_price", { ascending: false });
        break;
      case "featured":
        query = query.order("is_featured", { ascending: false }).order("created_at", { ascending: false });
        break;
      default:
        query = query.order("created_at", { ascending: false });
    }

    const limit = Math.min(Math.max(params.limit ?? 24, 1), 100);
    const offset = Math.max(params.offset ?? 0, 0);
    query = query.range(offset, offset + limit - 1);

    const { data, error, count } = await query;
    if (error || !data) return { products: [], total: 0, configured: true };

    let list = data as unknown as Product[];

    // Refine by variant size / color in memory for accurate join semantics
    if (params.size) {
      const targetSize = params.size.toLowerCase();
      list = list.filter((p) =>
        (p.product_variants || []).some(
          (v) => v.is_active && v.size.toLowerCase() === targetSize
        )
      );
    }
    if (params.color) {
      const targetColor = params.color.toLowerCase();
      list = list.filter((p) =>
        (p.product_variants || []).some(
          (v) => v.is_active && v.color.toLowerCase() === targetColor
        )
      );
    }

    return {
      products: list,
      total: params.size || params.color ? list.length : count ?? list.length,
      configured: true,
    };
  } catch {
    return { products: [], total: 0, configured: true };
  }
}

export async function getProductBySlug(slug: string): Promise<{
  product: Product | null;
  reviews: Review[];
  related: Product[];
}> {
  if (!isSupabaseConfigured()) return { product: null, reviews: [], related: [] };

  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("products")
      .select(PRODUCT_SELECT)
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();

    if (error || !data) return { product: null, reviews: [], related: [] };

    const product = data as unknown as Product;

    const [{ data: reviewsData }, { data: relatedData }] = await Promise.all([
      supabase
        .from("reviews")
        .select("*")
        .eq("product_id", product.id)
        .eq("is_approved", true)
        .order("created_at", { ascending: false }),
      supabase
        .from("products")
        .select(PRODUCT_SELECT)
        .eq("is_active", true)
        .eq("product_type", product.product_type)
        .eq("department", product.department)
        .neq("id", product.id)
        .order("created_at", { ascending: false })
        .limit(4),
    ]);

    return {
      product,
      reviews: (reviewsData || []) as Review[],
      related: (relatedData || []) as unknown as Product[],
    };
  } catch {
    return { product: null, reviews: [], related: [] };
  }
}
