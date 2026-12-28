import { describe, expect, it } from "vitest";
import {
  calculateCouponDiscount,
  calculateOrderTotals,
  canTransitionOrderStatus,
} from "@/lib/pricing";
import { createOrderSchema, productUpsertSchema } from "@/lib/validation";
import { getEffectiveUnitPrice } from "@/lib/utils";

describe("Pricing & Coupon Engine", () => {
  it("calculates discounted unit price accurately", () => {
    const res = getEffectiveUnitPrice(4000, 15);
    expect(res.unitPrice).toBe(3400);
    expect(res.originalPrice).toBe(4000);
    expect(res.hasDiscount).toBe(true);
  });

  it("computes free shipping when net subtotal exceeds threshold", () => {
    const totals = calculateOrderTotals({
      items: [
        { productType: "clothing", unitPrice: 3000, quantity: 2 },
        { productType: "shoes", unitPrice: 1500, quantity: 1 },
      ],
      discountAmount: 500,
      defaultShippingFee: 250,
      freeShippingThreshold: 5000,
      taxPercent: 0,
    });
    expect(totals.subtotal).toBe(7500);
    expect(totals.discountAmount).toBe(500);
    expect(totals.shippingFee).toBe(0);
    expect(totals.totalAmount).toBe(7000);
  });

  it("charges default shipping below threshold and adds tax", () => {
    const totals = calculateOrderTotals({
      items: [{ productType: "shoes", unitPrice: 2000, quantity: 1 }],
      defaultShippingFee: 250,
      freeShippingThreshold: 5000,
      taxPercent: 10,
    });
    expect(totals.shippingFee).toBe(250);
    expect(totals.taxAmount).toBe(200);
    expect(totals.totalAmount).toBe(2450);
  });

  it("applies percentage coupon only to eligible product type with max cap", () => {
    const res = calculateCouponDiscount(
      {
        discount_type: "percentage",
        discount_value: 20,
        min_order_amount: 3000,
        max_discount_amount: 700,
        applies_to_type: "shoes",
        usage_limit: 50,
        used_count: 5,
        starts_at: null,
        expires_at: null,
        is_active: true,
      },
      2000,
      4000
    );
    expect(res.valid).toBe(true);
    expect(res.discountAmount).toBe(700);
  });

  it("rejects shoes-only coupon when cart has only clothing", () => {
    const res = calculateCouponDiscount(
      {
        discount_type: "fixed",
        discount_value: 500,
        min_order_amount: 0,
        max_discount_amount: null,
        applies_to_type: "shoes",
        usage_limit: null,
        used_count: 0,
        starts_at: null,
        expires_at: null,
        is_active: true,
      },
      3500,
      0
    );
    expect(res.valid).toBe(false);
    expect(res.discountAmount).toBe(0);
  });
});

describe("Order Status Transitions", () => {
  it("blocks modifying Cancelled orders", () => {
    expect(canTransitionOrderStatus("Cancelled", "Confirmed").allowed).toBe(false);
  });

  it("allows Delivered -> Returned but blocks Delivered -> Shipped", () => {
    expect(canTransitionOrderStatus("Delivered", "Returned").allowed).toBe(true);
    expect(canTransitionOrderStatus("Delivered", "Shipped").allowed).toBe(false);
  });
});

describe("Validation Schemas", () => {
  it("accepts a valid clothing product payload with variants", () => {
    const parsed = productUpsertSchema.safeParse({
      name: "Oxford Cotton Shirt",
      product_type: "clothing",
      department: "men",
      sku_prefix: "WNF-M-SH",
      base_price: 3500,
      variants: [
        {
          sku: "WNF-M-SH-BLK-M",
          size: "M",
          color: "Black",
          color_hex: "#111110",
          stock_quantity: 12,
        },
      ],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects product with zero variants", () => {
    const parsed = productUpsertSchema.safeParse({
      name: "No Variants Shoe",
      product_type: "shoes",
      department: "women",
      sku_prefix: "WNF-W-SH",
      base_price: 4500,
      variants: [],
    });
    expect(parsed.success).toBe(false);
  });

  it("rejects order with invalid idempotency key or empty items", () => {
    const parsed = createOrderSchema.safeParse({
      idempotency_key: "short",
      payment_method: "cod",
      customer_name: "Ali",
      customer_email: "ali@example.com",
      customer_phone: "03001234567",
      shipping_address: {
        recipient_name: "Ali",
        phone: "03001234567",
        street_line1: "House 12, Street 4",
        city: "Lahore",
        province: "Punjab",
        country: "Pakistan",
      },
      items: [],
    });
    expect(parsed.success).toBe(false);
  });
});
