import "server-only";
import crypto from "crypto";
import type { PaymentMethod } from "@/lib/types";

export interface PaymentProviderStatus {
  provider: Exclude<PaymentMethod, "cod">;
  configured: boolean;
  environment: string;
  missingEnv: string[];
}

export function getPaymentProviderStatus(
  provider: Exclude<PaymentMethod, "cod">
): PaymentProviderStatus {
  if (provider === "safepay") {
    const missing = ["SAFEPAY_API_KEY", "SAFEPAY_SECRET_KEY", "SAFEPAY_WEBHOOK_SECRET"].filter(
      (k) => !process.env[k]
    );
    return {
      provider,
      configured: missing.length === 0,
      environment: process.env.SAFEPAY_ENVIRONMENT || "sandbox",
      missingEnv: missing,
    };
  }
  if (provider === "jazzcash") {
    const missing = [
      "JAZZCASH_MERCHANT_ID",
      "JAZZCASH_PASSWORD",
      "JAZZCASH_INTEGRITY_SALT",
    ].filter((k) => !process.env[k]);
    return {
      provider,
      configured: missing.length === 0,
      environment: process.env.JAZZCASH_ENVIRONMENT || "sandbox",
      missingEnv: missing,
    };
  }
  const missing = ["EASYPAISA_STORE_ID", "EASYPAISA_HASH_KEY", "EASYPAISA_SECRET_KEY"].filter(
    (k) => !process.env[k]
  );
  return {
    provider: "easypaisa",
    configured: missing.length === 0,
    environment: process.env.EASYPAISA_ENVIRONMENT || "sandbox",
    missingEnv: missing,
  };
}

/**
 * Constant-time HMAC-SHA256 webhook signature verification.
 * Payments are NEVER marked paid without a valid verified signature from the provider.
 */
export function verifyHmacSignature(
  rawBody: string,
  receivedSignature: string,
  secret: string
): boolean {
  if (!rawBody || !receivedSignature || !secret) return false;
  const expected = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const cleanReceived = receivedSignature.trim().toLowerCase().replace(/^sha256=/, "");
  if (expected.length !== cleanReceived.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(cleanReceived, "hex"));
  } catch {
    return false;
  }
}

export function getWebhookSecret(provider: Exclude<PaymentMethod, "cod">): string | null {
  if (provider === "safepay") return process.env.SAFEPAY_WEBHOOK_SECRET || null;
  if (provider === "jazzcash") return process.env.JAZZCASH_INTEGRITY_SALT || null;
  return process.env.EASYPAISA_HASH_KEY || null;
}

/**
 * Initiates a hosted checkout session for a Pakistani payment provider.
 * Strictly refuses to fake success when merchant credentials are missing.
 */
export async function initiateOnlinePayment(params: {
  provider: Exclude<PaymentMethod, "cod">;
  orderNumber: string;
  amount: number;
  currency: string;
  customerEmail: string;
  customerPhone: string;
  returnUrl: string;
  cancelUrl: string;
}): Promise<
  | { ok: true; redirectUrl: string; providerReference: string }
  | { ok: false; code: "NOT_CONFIGURED" | "GATEWAY_ERROR"; message: string }
> {
  const status = getPaymentProviderStatus(params.provider);
  if (!status.configured) {
    return {
      ok: false,
      code: "NOT_CONFIGURED",
      message: `${params.provider.toUpperCase()} credentials are not configured yet (${status.missingEnv.join(
        ", "
      )}). Please use Cash on Delivery or configure merchant credentials on the server.`,
    };
  }

  if (params.provider === "safepay") {
    const baseUrl =
      status.environment === "production"
        ? "https://api.getsafepay.com"
        : "https://sandbox.api.getsafepay.com";
    try {
      const initRes = await fetch(`${baseUrl}/order/v1/init`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client: process.env.SAFEPAY_API_KEY,
          amount: Math.round(params.amount),
          currency: params.currency || "PKR",
          environment: status.environment === "production" ? "production" : "sandbox",
        }),
      });
      if (!initRes.ok) {
        return {
          ok: false,
          code: "GATEWAY_ERROR",
          message: "Unable to initialize Safepay checkout session.",
        };
      }
      const data = await initRes.json();
      const token: string | undefined = data?.data?.token;
      if (!token) {
        return {
          ok: false,
          code: "GATEWAY_ERROR",
          message: "Safepay did not return a valid session token.",
        };
      }
      const checkoutHost =
        status.environment === "production"
          ? "https://getsafepay.com"
          : "https://sandbox.api.getsafepay.com";
      const redirectUrl = `${checkoutHost}/checkout/pay?tracker=${encodeURIComponent(
        token
      )}&order_id=${encodeURIComponent(params.orderNumber)}&redirect_url=${encodeURIComponent(
        params.returnUrl
      )}&cancel_url=${encodeURIComponent(params.cancelUrl)}`;
      return { ok: true, redirectUrl, providerReference: token };
    } catch {
      return {
        ok: false,
        code: "GATEWAY_ERROR",
        message: "Network error communicating with Safepay.",
      };
    }
  }

  // JazzCash & EasyPaisa use merchant-specific form POST signing verified via their portal keys
  return {
    ok: false,
    code: "GATEWAY_ERROR",
    message: `${params.provider.toUpperCase()} merchant form redirect endpoint requires activation from your merchant portal. Please use Safepay or Cash on Delivery.`,
  };
}
