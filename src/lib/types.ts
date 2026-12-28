export type Department = "men" | "women" | "kids";
export type ProductType = "clothing" | "shoes";
export type AdminRole = "super_admin" | "manager" | "inventory_clerk" | "support";
export type OrderStatus =
  | "New"
  | "Confirmed"
  | "Processing"
  | "Shipped"
  | "Delivered"
  | "Cancelled"
  | "Returned";
export type PaymentMethod = "cod" | "safepay" | "jazzcash" | "easypaisa";
export type PaymentStatus = "pending" | "awaiting_verification" | "paid" | "failed" | "refunded";
export type DiscountType = "percentage" | "fixed";

export interface Category {
  id: string;
  name: string;
  slug: string;
  department: Department;
  product_type: ProductType;
  description: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductImage {
  id: string;
  product_id: string;
  url: string;
  alt_text: string;
  color: string | null;
  is_primary: boolean;
  sort_order: number;
}

export interface InventoryRecord {
  id: string;
  variant_id: string;
  stock_quantity: number;
  reserved_quantity: number;
  low_stock_threshold: number;
  updated_at: string;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  sku: string;
  size: string;
  color: string;
  color_hex: string;
  price_override: number | null;
  compare_at_price_override: number | null;
  weight_grams: number | null;
  is_active: boolean;
  inventory?: InventoryRecord | InventoryRecord[] | null;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  product_type: ProductType;
  department: Department;
  category_id: string | null;
  brand: string;
  sku_prefix: string;
  description: string;
  material_care: string | null;
  size_guide: string | null;
  base_price: number;
  compare_at_price: number | null;
  discount_percent: number;
  is_featured: boolean;
  is_active: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  categories?: Category | null;
  product_images?: ProductImage[];
  product_variants?: ProductVariant[];
}

export interface StoreSettings {
  id: number;
  store_name: string;
  tagline: string;
  support_email: string;
  support_phone: string;
  whatsapp_number: string;
  store_address: string;
  currency_code: string;
  currency_symbol: string;
  default_shipping_fee: number;
  free_shipping_threshold: number;
  tax_percent: number;
  cod_enabled: boolean;
  online_payment_enabled: boolean;
  payment_provider: "safepay" | "jazzcash" | "easypaisa";
  announcement_text: string;
  updated_at?: string;
}

export interface ShippingAddress {
  recipient_name: string;
  phone: string;
  street_line1: string;
  street_line2?: string | null;
  city: string;
  province: string;
  postal_code?: string | null;
  country: string;
}

export interface SavedAddress extends ShippingAddress {
  id: string;
  user_id: string;
  label: string;
  is_default: boolean;
  created_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  product_type: ProductType;
  department: Department;
  sku: string;
  size: string;
  color: string;
  image_url: string | null;
  unit_price: number;
  quantity: number;
  line_total: number;
}

export interface OrderStatusHistory {
  id: string;
  order_id: string;
  from_status: OrderStatus | null;
  to_status: OrderStatus;
  note: string | null;
  changed_by: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_number: string;
  user_id: string | null;
  status: OrderStatus;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  subtotal: number;
  discount_amount: number;
  shipping_fee: number;
  tax_amount: number;
  total_amount: number;
  coupon_code: string | null;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  shipping_address_snapshot: ShippingAddress;
  customer_notes: string | null;
  admin_notes: string | null;
  courier_name: string | null;
  tracking_number: string | null;
  inventory_deducted: boolean;
  confirmed_at: string | null;
  shipped_at: string | null;
  delivered_at: string | null;
  cancelled_at: string | null;
  returned_at: string | null;
  created_at: string;
  updated_at: string;
  order_items?: OrderItem[];
  order_status_history?: OrderStatusHistory[];
}

export interface CartClientItem {
  variantId: string;
  productId: string;
  slug: string;
  name: string;
  productType: ProductType;
  department: Department;
  sku: string;
  size: string;
  color: string;
  colorHex: string;
  unitPrice: number;
  originalPrice: number;
  imageUrl: string | null;
  quantity: number;
  maxStock: number;
}

export interface Review {
  id: string;
  product_id: string;
  user_id: string;
  reviewer_name: string;
  rating: number;
  title: string | null;
  comment: string;
  is_verified_purchase: boolean;
  is_approved: boolean;
  created_at: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discount_type: DiscountType;
  discount_value: number;
  min_order_amount: number;
  max_discount_amount: number | null;
  applies_to_type: ProductType | null;
  usage_limit: number | null;
  used_count: number;
  starts_at: string | null;
  expires_at: string | null;
  is_active: boolean;
  created_at: string;
}
