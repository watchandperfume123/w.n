import { Suspense } from "react";
import { getActiveCategories, queryStorefrontProducts } from "@/lib/queries/storefront";
import { CatalogBrowser } from "@/components/store/CatalogBrowser";
import type { Department } from "@/lib/types";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Shoes",
};

export default async function ShoesPage({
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
      productType: "shoes",
      department: dept === "men" || dept === "women" || dept === "kids" ? dept : undefined,
      categorySlug,
      search,
      size,
      color,
      sort,
      limit: 48,
    }),
    getActiveCategories({ productType: "shoes" }),
  ]);

  return (
    <Suspense fallback={<div className="p-16 text-center text-sm text-[#6b6863]">Loading shoes...</div>}>
      <CatalogBrowser
        title="Footwear"
        subtitle="Formal leather shoes, sneakers, heels, khussas, and kids' footwear with live inventory per shoe size and color."
        fixedType="shoes"
        products={products}
        total={total}
        categories={categories}
        configured={configured}
      />
    </Suspense>
  );
}
