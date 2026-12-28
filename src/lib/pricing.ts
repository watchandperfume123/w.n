import type { Coupon, ProductType } from "./types";

export interface PricedLineInput {
  productType: ProductType;
  unitPrice: number;
  quantity: number;
}

export interface OrderPricingSummary {
  subtotal: number;
  discountAmount: number;
  shippingFee: number;
  taxAmount: number;
  totalAmount: number;
  clothingSubtotal: number;
  shoesSubtotal: number;
}

export function calculateCouponDiscount(
  coupon: Pick<
    Coupon,
    | "discount_type"
    | "discount_value"
    | "min_order_amount"
    | "max_discount_amount"
    | "applies_to_type"
    | "usage_limit"
    | "used_count"
    | "starts_at"
    | "expires_at"
    | "is_active"
  >,
  clothingSubtotal: number,
  shoesSubtotal: number,
  now = new Date()
): { valid: boolean; discountAmount: number; error?: string } {
  const subtotal = Math.round((clothingSubtotal + shoesSubtotal) * 100) / 100;

  if (!coupon.is_active) {
    return { valid: false, discountAmount: 0, error: "This coupon is no longer active." };
  }
  if (coupon.starts_at && now < new Date(coupon.starts_at)) {
    return { valid: false, discountAmount: 0, error: "This coupon is not active yet." };
  }
  if (coupon.expires_at && now > new Date(coupon.expires_at)) {
    return { valid: false, discountAmount: 0, error: "This coupon has expired." };
  }
  if (coupon.usage_limit !== null && coupon.used_count >= coupon.usage_limit) {
    return { valid: false, discountAmount: 0, error: "This coupon usage limit has been reached." };
  }

  const eligible =
    coupon.applies_to_type === "clothing"
      ? clothingSubtotal
      : coupon.applies_to_type === "shoes"
      ? shoesSubtotal
      : subtotal;

  if (eligible <= 0) {
    return {
      valid: false,
      discountAmount: 0,
      error: `This coupon applies only to ${coupon.applies_to_type} items.`,
    };
  }

  if (subtotal < Number(coupon.min_order_amount || 0)) {
    return {
      valid: false,
      discountAmount: 0,
      error: `Minimum order of Rs. ${Number(coupon.min_order_amount).toLocaleString("en-PK")} is required.`,
    };
  }

  let discount =
    coupon.discount_type === "percentage"
      ? Math.round(eligible * (Number(coupon.discount_value) / 100) * 100) / 100
      : Math.min(Number(coupon.discount_value), eligible);

  if (coupon.max_discount_amount !== null) {
    discount = Math.min(discount, Number(coupon.max_discount_amount));
  }

  discount = Math.min(discount, subtotal);
  return { valid: true, discountAmount: Math.round(discount * 100) / 100 };
}

export function calculateOrderTotals(params: {
  items: PricedLineInput[];
  discountAmount?: number;
  defaultShippingFee: number;
  freeShippingThreshold: number;
  taxPercent: number;
}): OrderPricingSummary {
  let clothingSubtotal = 0;
  let shoesSubtotal = 0;

  for (const item of params.items) {
    const lineTotal = Math.round(item.unitPrice * item.quantity * 100) / 100;
    if (item.productType === "clothing") clothingSubtotal += lineTotal;
    else shoesSubtotal += lineTotal;
  }

  const subtotal = Math.round((clothingSubtotal + shoesSubtotal) * 100) / 100;
  const discountAmount = Math.min(Math.max(Number(params.discountAmount ?? 0), 0), subtotal);
  const net = Math.max(subtotal - discountAmount, 0);

  const shippingFee =
    subtotal === 0
      ? 0
      : params.freeShippingThreshold > 0 && net >= params.freeShippingThreshold
      ? 0
      : Math.max(Number(params.defaultShippingFee || 0), 0);

  const taxAmount = Math.round(net * (Math.max(Number(params.taxPercent || 0), 0) / 100) * 100) / 100;
  const totalAmount = Math.round(Math.max(net + shippingFee + taxAmount, 0) * 100) / 100;

  return {
    subtotal,
    discountAmount,
    shippingFee,
    taxAmount,
    totalAmount,
    clothingSubtotal: Math.round(clothingSubtotal * 100) / 100,
    shoesSubtotal: Math.round(shoesSubtotal * 100) / 100,
  };
}

export function canTransitionOrderStatus(
  fromStatus: string,
  toStatus: string
): { allowed: boolean; error?: string } {
  if (fromStatus === toStatus) return { allowed: true };
  if (fromStatus === "Cancelled" || fromStatus === "Returned") {
    return { allowed: false, error: `Cannot change status of a ${fromStatus} order.` };
  }
  if (fromStatus === "Delivered" && toStatus !== "Returned") {
    return { allowed: false, error: "Delivered orders can only move to Returned." };
  }
  return { allowed: true };
}
