import crypto from "crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { verifyHmacSignature } from "@/lib/payments";

describe("Payment Webhook HMAC Verification", () => {
  it("accepts a valid SHA-256 HMAC signature", () => {
    const secret = "test_webhook_secret_key";
    const body = JSON.stringify({ order_number: "WNF-20261228-001001", state: "paid" });
    const sig = crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex");
    expect(verifyHmacSignature(body, sig, secret)).toBe(true);
    expect(verifyHmacSignature(body, `sha256=${sig}`, secret)).toBe(true);
  });

  it("rejects tampered payloads or invalid signatures", () => {
    const secret = "test_webhook_secret_key";
    const body = JSON.stringify({ order_number: "WNF-20261228-001001", state: "paid" });
    const sig = crypto.createHmac("sha256", secret).update(body, "utf8").digest("hex");
    const tampered = JSON.stringify({ order_number: "WNF-20261228-001001", state: "refunded" });
    expect(verifyHmacSignature(tampered, sig, secret)).toBe(false);
    expect(verifyHmacSignature(body, "deadbeef", secret)).toBe(false);
    expect(verifyHmacSignature(body, "", secret)).toBe(false);
  });
});
