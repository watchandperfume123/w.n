import { Suspense } from "react";
import { getActiveCategories, queryStorefrontProducts } from "@/lib/queries/storefront";
import { CatalogBrowser } from "@/components/store/CatalogBrowser";
import type { Department } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Clothing",
};

export default async function ClothingPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const dept = typeof sp.department === "string" ? (sp.department as Department) : undefined;
  const categorySlug = typeof sp.category === "string" ? sp.category : undefined;
  const search = typeof sp.q === "string" ? sp.q : undefined;
  const size = typeof sp.size === "string" ? sp.size : undefined;
  const color = typeof sp.color === "string" ? sp.color : undefined;
  const sort = (typeof sp.sort === "string" ? sp.sort : "newest") as
    | "newest"
    | "price_asc"
    | "price_desc"
    | "featured";

  const [{ products, total, configured }, categories] = await Promise.all([
    queryStorefrontProducts({
      productType: "clothing",
      department: dept === "men" || dept === "women" || dept === "kids" ? dept : undefined,
      categorySlug,
      search,
      size,
      color,
      sort,
      limit: 48,
    }),
    getActiveCategories({ productType: "clothing" }),
  ]);

  return (
    <Suspense fallback={<div className="p-16 text-center text-sm text-[#6b6863]">Loading clothing...</div>}>
      <CatalogBrowser
        title="Clothing"
        subtitle="Tailored apparel across Men's, Women's, and Kids' wardrobes — with live stock availability by size and color."
        fixedType="clothing"
        products={products}
        total={total}
        categories={categories}
        configured={configured}
      />
    </Suspense>
  );
}
