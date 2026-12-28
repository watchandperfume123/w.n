import { z } from "zod";

export const departmentSchema = z.enum(["men", "women", "kids"]);
export const productTypeSchema = z.enum(["clothing", "shoes"]);
export const orderStatusSchema = z.enum([
  "New",
  "Confirmed",
  "Processing",
  "Shipped",
  "Delivered",
  "Cancelled",
  "Returned",
]);
export const paymentMethodSchema = z.enum(["cod", "safepay", "jazzcash", "easypaisa"]);

export const productVariantInputSchema = z.object({
  id: z.string().uuid().optional(),
  sku: z.string().trim().min(2, "SKU is required").max(64),
  size: z.string().trim().min(1, "Size is required").max(24),
  color: z.string().trim().min(1, "Color is required").max(40),
  color_hex: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, "Valid hex color required")
    .default("#111110"),
  price_override: z.number().nonnegative().nullable().optional(),
  compare_at_price_override: z.number().nonnegative().nullable().optional(),
  weight_grams: z.number().int().nonnegative().nullable().optional(),
  stock_quantity: z.number().int().min(0, "Stock cannot be negative"),
  low_stock_threshold: z.number().int().min(0).default(5),
  is_active: z.boolean().default(true),
});

export const productImageInputSchema = z.object({
  id: z.string().uuid().optional(),
  url: z.string().url("Valid image URL required"),
  alt_text: z.string().max(200).default(""),
  color: z.string().max(40).nullable().optional(),
  is_primary: z.boolean().default(false),
  sort_order: z.number().int().min(0).default(0),
});

export const productUpsertSchema = z.object({
  name: z.string().trim().min(2, "Product name is required").max(160),
  slug: z.string().trim().max(100).optional(),
  product_type: productTypeSchema,
  department: departmentSchema,
  category_id: z.string().uuid().nullable().optional(),
  brand: z.string().trim().min(1).max(80).default("W.N. FASHION"),
  sku_prefix: z.string().trim().min(2, "SKU prefix is required").max(32),
  description: z.string().max(5000).default(""),
  material_care: z.string().max(2000).nullable().optional(),
  size_guide: z.string().max(2000).nullable().optional(),
  base_price: z.number().positive("Base price must be greater than zero"),
  compare_at_price: z.number().nonnegative().nullable().optional(),
  discount_percent: z.number().min(0).max(95).default(0),
  is_featured: z.boolean().default(false),
  is_active: z.boolean().default(true),
  images: z.array(productImageInputSchema).default([]),
  variants: z.array(productVariantInputSchema).min(1, "At least one size/color variant is required"),
});

export const shippingAddressSchema = z.object({
  recipient_name: z.string().trim().min(2, "Recipient name is required").max(120),
  phone: z.string().trim().min(7, "Valid phone number is required").max(25),
  street_line1: z.string().trim().min(4, "Street address is required").max(240),
  street_line2: z.string().trim().max(240).nullable().optional(),
  city: z.string().trim().min(2, "City is required").max(80),
  province: z.string().trim().min(2, "Province is required").max(80),
  postal_code: z.string().trim().max(20).nullable().optional(),
  country: z.string().trim().min(2).max(60).default("Pakistan"),
});

export const createOrderSchema = z.object({
  idempotency_key: z.string().min(8).max(120),
  payment_method: paymentMethodSchema.default("cod"),
  customer_name: z.string().trim().min(2, "Full name is required").max(120),
  customer_email: z.string().trim().email("Valid email address is required"),
  customer_phone: z.string().trim().min(7, "Valid phone number is required").max(25),
  shipping_address: shippingAddressSchema,
  customer_notes: z.string().max(600).nullable().optional(),
  coupon_code: z.string().trim().max(40).nullable().optional(),
  items: z
    .array(
      z.object({
        variant_id: z.string().uuid("Invalid product variant"),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1, "Cart cannot be empty"),
});

export const updateOrderStatusSchema = z.object({
  status: orderStatusSchema,
  note: z.string().max(500).nullable().optional(),
  courier_name: z.string().max(100).nullable().optional(),
  tracking_number: z.string().max(100).nullable().optional(),
  admin_notes: z.string().max(1000).nullable().optional(),
});

export const inventoryAdjustSchema = z.object({
  variant_id: z.string().uuid(),
  delta: z.number().int().refine((v) => v !== 0, "Adjustment cannot be zero"),
  reason: z.string().trim().min(2, "Reason is required").max(200),
});

export const couponUpsertSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .transform((v) => v.toUpperCase()),
  description: z.string().max(240).default(""),
  discount_type: z.enum(["percentage", "fixed"]),
  discount_value: z.number().positive(),
  min_order_amount: z.number().min(0).default(0),
  max_discount_amount: z.number().positive().nullable().optional(),
  applies_to_type: productTypeSchema.nullable().optional(),
  usage_limit: z.number().int().positive().nullable().optional(),
  starts_at: z.string().nullable().optional(),
  expires_at: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
});

export const categoryUpsertSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().trim().max(100).optional(),
  department: departmentSchema,
  product_type: productTypeSchema,
  description: z.string().max(500).nullable().optional(),
  image_url: z.string().url().nullable().optional().or(z.literal("")),
  sort_order: z.number().int().min(0).default(0),
  is_active: z.boolean().default(true),
});

export const storeSettingsSchema = z.object({
  store_name: z.string().trim().min(2).max(80),
  tagline: z.string().max(160).default(""),
  support_email: z.string().trim().email().or(z.literal("")).default(""),
  support_phone: z.string().max(30).default(""),
  whatsapp_number: z.string().max(30).default(""),
  store_address: z.string().max(300).default(""),
  currency_code: z.string().min(3).max(6).default("PKR"),
  currency_symbol: z.string().min(1).max(8).default("Rs."),
  default_shipping_fee: z.number().min(0).default(250),
  free_shipping_threshold: z.number().min(0).default(5000),
  tax_percent: z.number().min(0).max(50).default(0),
  cod_enabled: z.boolean().default(true),
  online_payment_enabled: z.boolean().default(false),
  payment_provider: z.enum(["safepay", "jazzcash", "easypaisa"]).default("safepay"),
  announcement_text: z.string().max(240).default(""),
});

export const contactMessageSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  email: z.string().trim().email("Valid email is required"),
  phone: z.string().max(30).optional(),
  subject: z.string().trim().min(2, "Subject is required").max(160),
  message: z.string().trim().min(10, "Please include a message of at least 10 characters").max(3000),
});

export const reviewCreateSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().max(120).optional(),
  comment: z.string().trim().min(5, "Review must be at least 5 characters").max(2000),
});

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, "Full name is required").max(120),
  email: z.string().trim().email("Valid email is required"),
  phone: z.string().trim().min(7, "Phone number is required").max(25),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128),
});

export const trackOrderSchema = z.object({
  order_number: z.string().trim().min(5, "Order number is required").max(40),
  contact: z.string().trim().min(5, "Email or phone used at checkout is required").max(120),
});
