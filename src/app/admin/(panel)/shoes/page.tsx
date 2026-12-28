import { ProductManager } from "@/components/admin/ProductManager";

export const metadata = { title: "Shoes Management | Admin" };

export default function AdminShoesPage() {
  return <ProductManager productType="shoes" />;
}
