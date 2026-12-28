import { notFound } from "next/navigation";
import { getProductBySlug } from "@/lib/queries/storefront";
import { ProductDetailClient } from "@/components/store/ProductDetailClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { product } = await getProductBySlug(slug);
  if (!product) return { title: "Product Not Found" };
  return {
    title: product.name,
    description: product.description?.slice(0, 160),
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { product, reviews, related } = await getProductBySlug(slug);
  if (!product) notFound();

  return <ProductDetailClient product={product} initialReviews={reviews} related={related} />;
}
