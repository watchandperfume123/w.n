import { NextResponse } from "next/server";
import { queryStorefrontProducts } from "@/lib/queries/storefront";
import type { Department, ProductType } from "@/lib/types";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get("type") as ProductType | null;
  const dept = searchParams.get("department") as Department | null;
  const category = searchParams.get("category") || undefined;
  const search = searchParams.get("q") || undefined;
  const size = searchParams.get("size") || undefined;
  const color = searchParams.get("color") || undefined;
  const minPrice = searchParams.get("minPrice") ? Number(searchParams.get("minPrice")) : undefined;
  const maxPrice = searchParams.get("maxPrice") ? Number(searchParams.get("maxPrice")) : undefined;
  const featured = searchParams.get("featured") === "true";
  const sort = (searchParams.get("sort") || "newest") as
    | "newest"
    | "price_asc"
    | "price_desc"
    | "featured";
  const limit = searchParams.get("limit") ? Number(searchParams.get("limit")) : 24;
  const offset = searchParams.get("offset") ? Number(searchParams.get("offset")) : 0;

  const result = await queryStorefrontProducts({
    productType: type === "clothing" || type === "shoes" ? type : undefined,
    department: dept === "men" || dept === "women" || dept === "kids" ? dept : undefined,
    categorySlug: category,
    search,
    size,
    color,
    minPrice: Number.isFinite(minPrice) ? minPrice : undefined,
    maxPrice: Number.isFinite(maxPrice) ? maxPrice : undefined,
    featured: featured || undefined,
    sort,
    limit: Number.isFinite(limit) ? limit : 24,
    offset: Number.isFinite(offset) ? offset : 0,
  });

  return NextResponse.json(result);
}
