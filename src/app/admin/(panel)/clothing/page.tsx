import { ProductManager } from "@/components/admin/ProductManager";

export const metadata = { title: "Clothing Management | Admin" };

export default function AdminClothingPage() {
  return <ProductManager productType="clothing" />;
}
