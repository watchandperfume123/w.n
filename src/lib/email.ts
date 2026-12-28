import "server-only";
import { Resend } from "resend";
import { getPublicAppUrl, isEmailConfigured } from "@/lib/env";
import { formatCurrency } from "@/lib/utils";
import type { OrderStatus } from "@/lib/types";

function getResend(): Resend | null {
  if (!isEmailConfigured()) return null;
  return new Resend(process.env.RESEND_API_KEY);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function sendOrderConfirmationEmail(params: {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  paymentMethod: string;
  totalAmount: number;
  currencySymbol?: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const resend = getResend();
  if (!resend) {
    return { sent: false, reason: "Email provider not configured" };
  }

  const from = process.env.EMAIL_FROM!;
  const appUrl = getPublicAppUrl();
  const trackUrl = `${appUrl}/track-order?order=${encodeURIComponent(params.orderNumber)}`;
  const safeName = escapeHtml(params.customerName);
  const safeOrder = escapeHtml(params.orderNumber);
  const safeMethod = escapeHtml(params.paymentMethod.toUpperCase());

  try {
    await resend.emails.send({
      from,
      to: params.customerEmail,
      subject: `Order Confirmed — ${params.orderNumber} | W.N. FASHION`,
      html: `
        <div style="font-family: Georgia, serif; max-width: 600px; margin: 0 auto; padding: 32px 24px; color: #111110; background: #faf9f6;">
          <h1 style="letter-spacing: 0.18em; font-size: 22px; margin: 0 0 8px;">W.N. FASHION</h1>
          <p style="font-family: Arial, sans-serif; color: #6b6863; font-size: 13px; margin: 0 0 28px;">Thank you for your order, ${safeName}.</p>
          <div style="background: #ffffff; border: 1px solid #e5e2dc; padding: 24px; font-family: Arial, sans-serif;">
            <p style="margin: 0 0 6px; font-size: 12px; color: #6b6863; text-transform: uppercase; letter-spacing: 0.1em;">Order Number</p>
            <p style="margin: 0 0 18px; font-size: 20px; font-weight: 700;">${safeOrder}</p>
            <p style="margin: 0 0 6px; font-size: 14px;"><strong>Payment Method:</strong> ${safeMethod}</p>
            <p style="margin: 0 0 20px; font-size: 14px;"><strong>Total Amount:</strong> ${escapeHtml(formatCurrency(params.totalAmount, params.currencySymbol || "Rs."))}</p>
            <a href="${trackUrl}" style="display: inline-block; background: #111110; color: #ffffff; text-decoration: none; padding: 12px 22px; font-size: 12px; letter-spacing: 0.12em; text-transform: uppercase;">Track Your Order</a>
          </div>
          <p style="font-family: Arial, sans-serif; font-size: 12px; color: #6b6863; margin-top: 24px;">We will notify you again when your order is confirmed and dispatched.</p>
        </div>
      `,
    });

    if (process.env.ADMIN_NOTIFICATION_EMAIL) {
      await resend.emails.send({
        from,
        to: process.env.ADMIN_NOTIFICATION_EMAIL,
        subject: `New Order Received: ${params.orderNumber} (${formatCurrency(params.totalAmount, params.currencySymbol || "Rs.")})`,
        html: `
          <p>A new order <strong>${safeOrder}</strong> was placed by ${safeName} (${escapeHtml(params.customerEmail)}).</p>
          <p>Payment: ${safeMethod} | Total: ${escapeHtml(formatCurrency(params.totalAmount, params.currencySymbol || "Rs."))}</p>
          <p><a href="${appUrl}/admin/orders">Open Admin Orders</a></p>
        `,
      });
    }

    return { sent: true };
  } catch (err) {
    return { sent: false, reason: err instanceof Error ? err.message : "Failed to send email" };
  }
}

export async function sendOrderStatusUpdateEmail(params: {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  newStatus: OrderStatus;
  note?: string | null;
  courierName?: string | null;
  trackingNumber?: string | null;
}): Promise<{ sent: boolean; reason?: string }> {
  const resend = getResend();
  if (!resend) return { sent: false, reason: "Email provider not configured" };

  const from = process.env.EMAIL_FROM!;
  const appUrl = getPublicAppUrl();
  const trackUrl = `${appUrl}/track-order?order=${encodeURIComponent(params.orderNumber)}`;

  try {
    await resend.emails.send({
      from,
      to: params.customerEmail,
      subject: `Order ${params.orderNumber} is now ${params.newStatus} | W.N. FASHION`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 28px 24px; color: #111110; background: #faf9f6;">
          <h2 style="font-family: Georgia, serif; letter-spacing: 0.16em; margin: 0 0 18px;">W.N. FASHION</h2>
          <p>Hello ${escapeHtml(params.customerName)},</p>
          <p>Your order <strong>${escapeHtml(params.orderNumber)}</strong> status has been updated to <strong>${escapeHtml(params.newStatus)}</strong>.</p>
          ${params.courierName ? `<p><strong>Courier:</strong> ${escapeHtml(params.courierName)}</p>` : ""}
          ${params.trackingNumber ? `<p><strong>Tracking #:</strong> ${escapeHtml(params.trackingNumber)}</p>` : ""}
          ${params.note ? `<p><strong>Note:</strong> ${escapeHtml(params.note)}</p>` : ""}
          <p style="margin-top: 24px;"><a href="${trackUrl}" style="display:inline-block;background:#111110;color:#fff;padding:12px 20px;text-decoration:none;font-size:12px;letter-spacing:0.1em;text-transform:uppercase;">View Live Status</a></p>
        </div>
      `,
    });
    return { sent: true };
  } catch (err) {
    return { sent: false, reason: err instanceof Error ? err.message : "Email failed" };
  }
}

export async function sendContactAlertEmail(params: {
  name: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}): Promise<void> {
  const resend = getResend();
  const to = process.env.ADMIN_NOTIFICATION_EMAIL;
  if (!resend || !to) return;

  try {
    await resend.emails.send({
      from: process.env.EMAIL_FROM!,
      to,
      replyTo: params.email,
      subject: `[Contact] ${params.subject}`,
      html: `
        <p><strong>From:</strong> ${escapeHtml(params.name)} (${escapeHtml(params.email)}) ${params.phone ? `— ${escapeHtml(params.phone)}` : ""}</p>
        <p><strong>Message:</strong></p>
        <p style="white-space: pre-wrap;">${escapeHtml(params.message)}</p>
      `,
    });
  } catch {
    // Non-fatal: message is already persisted in Supabase contact_messages
  }
}
