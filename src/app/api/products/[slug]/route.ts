import { NextResponse } from "next/server";
import { getProductBySlug } from "@/lib/queries/storefront";

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const data = await getProductBySlug(slug);
  if (!data.product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  return NextResponse.json(data);
}
