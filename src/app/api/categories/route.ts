import { NextResponse } from "next/server";
import { getActiveCategories } from "@/lib/queries/storefront";
import type { Department, ProductType } from "@/lib/types";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const department = searchParams.get("department") as Department | null;
  const productType = searchParams.get("type") as ProductType | null;
  const categories = await getActiveCategories({
    department:
      department === "men" || department === "women" || department === "kids"
        ? department
        : undefined,
    productType:
      productType === "clothing" || productType === "shoes" ? productType : undefined,
  });
  return NextResponse.json({ categories });
}
