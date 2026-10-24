export type { OrderItemSummary } from "./templates";
import nodemailer, { type Transporter } from "nodemailer";
import { prisma } from "@/lib/db";
import {
  buildOrderConfirmationTemplate,
  buildAdminOrderNotificationTemplate,
  buildAdminOrderStatusUpdateTemplate,
  buildSessionSummaryTemplate,
  buildImportantEventAlertTemplate,
  buildContactNotificationTemplate,
  OrderItemSummary,
  SessionSummaryData,
} from "./templates";

const SMTP_HOST = process.env.SMTP_HOST || "smtp.hostinger.com";
const SMTP_PORT = parseInt(process.env.SMTP_PORT || "465", 10);
const SMTP_USER = process.env.SMTP_USER || "order@saweracollection.com";
const SMTP_PASS = process.env.SMTP_PASS || process.env.SMTP_PASSWORD || "";

// Separate email identities for orders vs. support
export const ORDERS_EMAIL = process.env.ORDERS_EMAIL || "order@saweracollection.com";
export const SUPPORT_EMAIL = process.env.SUPPORT_EMAIL || "support@saweracollection.com";
export const ANALYTICS_ALERT_EMAIL = process.env.ANALYTICS_ALERT_EMAIL || "raowaqar127@gmail.com";
export const SESSION_SUMMARY_EMAIL = process.env.SESSION_SUMMARY_EMAIL || "a4rehman.ai1@gmail.com";
export const ADMIN_EMAIL = process.env.ADMIN_EMAIL || ANALYTICS_ALERT_EMAIL;

const FROM_NAME = "Sawera Collection";

/**
 * Creates a reusable server-side Nodemailer transporter with connection pooling.
 */
let mainTransporter: Transporter | null = null;
let supportTransporter: Transporter | null = null;

/**
 * Test utility: override transporter for unit / integration tests
 */
export function setCustomTransporter(transporter: Transporter | null) {
  mainTransporter = transporter;
}

/**
 * Creates or reuses a server-side Nodemailer transporter with connection pooling.
 */
function getTransporter(): Transporter | null {
  if (mainTransporter) {
    return mainTransporter;
  }

  const pass = process.env.SMTP_PASS || process.env.SMTP_PASSWORD || "";
  if (!pass || !SMTP_USER) {
    return null;
  }

  if (!mainTransporter) {
    mainTransporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      auth: {
        user: SMTP_USER,
        pass,
      },
    });
  }

  return mainTransporter;
}

function getSupportTransporter(): Transporter | null {
  const supportUser = process.env.SUPPORT_SMTP_USER || SUPPORT_EMAIL;
  const supportPass = process.env.SUPPORT_SMTP_PASS || "";
  if (!supportPass || !supportUser) {
    return null;
  }

  if (!supportTransporter) {
    supportTransporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      auth: {
        user: supportUser,
        pass: supportPass,
      },
    });
  }

  return supportTransporter;
}

function isValidEmail(email?: string | null): boolean {
  if (!email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !email.includes("example.com");
}

export async function recordEmailLog(data: {
  orderId?: string | null;
  customerName?: string | null;
  recipient: string;
  emailType: string;
  subject: string;
  status: "Sent" | "Failed" | "Pending";
  provider?: string;
  messageId?: string | null;
  providerResponse?: string | null;
  errorMessage?: string | null;
  metadata?: any;
}) {
  try {
    const metaStr = data.metadata ? (typeof data.metadata === "string" ? data.metadata : JSON.stringify(data.metadata)) : null;
    await prisma.emailLog.create({
      data: {
        orderId: data.orderId || null,
        customerName: data.customerName || null,
        recipient: data.recipient,
        emailType: data.emailType,
        subject: data.subject,
        status: data.status,
        provider: data.provider || "Hostinger SMTP",
        messageId: data.messageId || null,
        providerResponse: data.providerResponse ? String(data.providerResponse).slice(0, 1000) : null,
        errorMessage: data.errorMessage ? String(data.errorMessage).slice(0, 1000) : null,
        metadata: metaStr,
      },
    });
  } catch (logErr) {
    // Non-blocking: Logging failure must never fail an order or checkout
    console.warn("[email-logger] Failed to persist email log record:", logErr);
  }
}

import { OrderActionType } from "@/types/email";


/**
 * 1. Send Order Confirmation email TO the customer
 *    FROM: order@saweracollection.com
 */
export async function sendOrderConfirmationToCustomer(params: {
  orderId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city?: string;
  zip?: string;
  paymentMethod?: string;
  items: OrderItemSummary[];
  subtotal: number;
  discountAmount?: number;
  couponCode?: string;
  totalAmount: number;
  dateTime: string;
  status: OrderActionType;
}): Promise<{ ok: boolean; message: string; messageId?: string }> {
  const transporter = getTransporter();
  const { subject, html } = buildOrderConfirmationTemplate(params);
  const emailType = params.status === "Placed" ? "customer_order_confirmation" : "customer_status_update";

  if (!transporter) {
    const msg = "SMTP credentials not configured";
    console.warn("[email] SMTP credentials not configured. Customer confirmation email skipped.");
    await recordEmailLog({
      orderId: params.orderId,
      customerName: params.customerName,
      recipient: params.customerEmail,
      emailType,
      subject,
      status: "Failed",
      errorMessage: msg,
      metadata: { params },
    });
    return { ok: false, message: msg };
  }
  if (!isValidEmail(params.customerEmail)) {
    const msg = "Invalid customer email address.";
    console.warn("[email] Invalid customer email — skipping confirmation.");
    await recordEmailLog({
      orderId: params.orderId,
      customerName: params.customerName,
      recipient: params.customerEmail,
      emailType,
      subject,
      status: "Failed",
      errorMessage: msg,
      metadata: { params },
    });
    return { ok: false, message: msg };
  }

  try {
    const info = await transporter.sendMail({
      from: `"${FROM_NAME}" <${ORDERS_EMAIL}>`,
      to: params.customerEmail,
      replyTo: ORDERS_EMAIL,
      subject,
      html,
    });

    console.info(`[email] Customer confirmation sent to ${params.customerEmail} for #${params.orderId}`);
    await recordEmailLog({
      orderId: params.orderId,
      customerName: params.customerName,
      recipient: params.customerEmail,
      emailType,
      subject,
      status: "Sent",
      messageId: info.messageId,
      providerResponse: info.response,
      metadata: { params },
    });
    return { ok: true, message: "Order confirmation sent to customer.", messageId: info.messageId };
  } catch (err: any) {
    const errorMsg = err?.message || String(err);
    console.error("[email] Failed to send customer confirmation:", errorMsg);
    await recordEmailLog({
      orderId: params.orderId,
      customerName: params.customerName,
      recipient: params.customerEmail,
      emailType,
      subject,
      status: "Failed",
      errorMessage: errorMsg,
      metadata: { params },
    });
    return { ok: false, message: "Failed to send customer confirmation email." };
  }
}

/**
 * 2. Send Admin/Owner Order Notification email TO raowaqar127@gmail.com
 *    FROM: order@saweracollection.com
 */
export async function sendAdminOrderNotification(params: {
  orderId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city?: string;
  zip?: string;
  paymentMethod?: string;
  items: OrderItemSummary[];
  subtotal: number;
  discountAmount?: number;
  couponCode?: string;
  totalAmount: number;
  dateTime: string;
  status: OrderActionType | string;
}): Promise<{ ok: boolean; message: string; messageId?: string }> {
  if (params.status && params.status !== "Placed") {
    return sendAdminOrderStatusNotification(params);
  }
  const transporter = getTransporter();
  const { subject, html } = buildAdminOrderNotificationTemplate(params);
  const recipients = Array.from(new Set([ORDERS_EMAIL, ADMIN_EMAIL].filter(Boolean))).join(", ");
  const emailType = "admin_order_notification";

  if (!transporter) {
    const msg = "SMTP credentials not configured";
    console.warn("[email] SMTP credentials not configured. Admin notification email skipped.");
    await recordEmailLog({
      orderId: params.orderId,
      customerName: params.customerName,
      recipient: recipients,
      emailType,
      subject,
      status: "Failed",
      errorMessage: msg,
      metadata: { params },
    });
    return { ok: false, message: msg };
  }

  try {
    const info = await transporter.sendMail({
      from: `"${FROM_NAME} Orders" <${ORDERS_EMAIL}>`,
      to: recipients,
      replyTo: ORDERS_EMAIL,
      subject,
      html,
    });

    console.info(`[email] Admin order notification sent for #${params.orderId} to ${recipients}`);
    await recordEmailLog({
      orderId: params.orderId,
      customerName: params.customerName,
      recipient: recipients,
      emailType,
      subject,
      status: "Sent",
      messageId: info.messageId,
      providerResponse: info.response,
      metadata: { params },
    });
    return { ok: true, message: "Admin order notification sent.", messageId: info.messageId };
  } catch (err: any) {
    const errorMsg = err?.message || String(err);
    console.error("[email] Failed to send admin order notification:", errorMsg);
    await recordEmailLog({
      orderId: params.orderId,
      customerName: params.customerName,
      recipient: recipients,
      emailType,
      subject,
      status: "Failed",
      errorMessage: errorMsg,
      metadata: { params },
    });
    return { ok: false, message: "Failed to send admin order notification." };
  }
}


/**
 * 2b. Send Admin/Owner Order Status Update notification email TO raowaqar127@gmail.com
 *     FROM: order@saweracollection.com
 */
export async function sendAdminOrderStatusNotification(params: {
  orderId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  city?: string;
  zip?: string;
  paymentMethod?: string;
  items: OrderItemSummary[];
  subtotal: number;
  discountAmount?: number;
  couponCode?: string;
  totalAmount: number;
  dateTime: string;
  status: OrderActionType | string;
}): Promise<{ ok: boolean; message: string; messageId?: string }> {
  const transporter = getTransporter();
  const { subject, html } = buildAdminOrderStatusUpdateTemplate(params);
  const recipients = Array.from(new Set([ORDERS_EMAIL, ADMIN_EMAIL].filter(Boolean))).join(", ");
  const emailType = "admin_status_update";

  if (!transporter) {
    const msg = "SMTP credentials not configured";
    console.warn("[email] SMTP credentials not configured. Admin status notification skipped.");
    await recordEmailLog({
      orderId: params.orderId,
      customerName: params.customerName,
      recipient: recipients,
      emailType,
      subject,
      status: "Failed",
      errorMessage: msg,
      metadata: { params },
    });
    return { ok: false, message: msg };
  }

  try {
    const info = await transporter.sendMail({
      from: `"${FROM_NAME} Orders" <${ORDERS_EMAIL}>`,
      to: recipients,
      replyTo: ORDERS_EMAIL,
      subject,
      html,
    });

    console.info(`[email] Admin status notification sent for #${params.orderId} (${params.status}) to ${recipients}`);
    await recordEmailLog({
      orderId: params.orderId,
      customerName: params.customerName,
      recipient: recipients,
      emailType,
      subject,
      status: "Sent",
      messageId: info.messageId,
      providerResponse: info.response,
      metadata: { params },
    });
    return { ok: true, message: "Admin status notification sent.", messageId: info.messageId };
  } catch (err: any) {
    const errorMsg = err?.message || String(err);
    console.error("[email] Failed to send admin status notification:", errorMsg);
    await recordEmailLog({
      orderId: params.orderId,
      customerName: params.customerName,
      recipient: recipients,
      emailType,
      subject,
      status: "Failed",
      errorMessage: errorMsg,
      metadata: { params },
    });
    return { ok: false, message: "Failed to send admin status notification." };
  }
}

/**
 * 2c. Authoritative unified status email — sends BOTH customer status update
 *     AND admin status update separately with error isolation.
 */
export async function sendOrderStatusEmail(params: {
  orderId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  shippingAddress: string;
  city?: string;
  zip?: string;
  paymentMethod?: string;
  items: OrderItemSummary[];
  subtotal?: number;
  discountAmount?: number;
  couponCode?: string;
  totalAmount: number;
  dateTime?: string;
  status: OrderActionType | string;
}): Promise<{ ok: boolean; message: string; customerResult?: any; adminResult?: any }> {
  const transporter = getTransporter();
  if (!transporter) {
    console.warn("[email] SMTP credentials not configured. Order status update emails skipped.");
    return { ok: false, message: "SMTP credentials not configured" };
  }

  const dateTime = params.dateTime || new Date().toLocaleString("en-PK", { timeZone: "Asia/Karachi" });
  const emailParams = {
    ...params,
    dateTime,
    customerEmail: params.customerEmail || "",
    subtotal: params.subtotal ?? params.totalAmount,
    discountAmount: params.discountAmount ?? 0,
    status: (params.status as OrderActionType) || "Processing",
  };

  // 1. Send customer status update notification (isolated)
  let customerResult = { ok: false, message: "No valid customer email" };
  if (params.customerEmail && isValidEmail(params.customerEmail)) {
    try {
      customerResult = await sendOrderConfirmationToCustomer({
        ...emailParams,
        customerEmail: params.customerEmail,
      });
    } catch (err: any) {
      console.error("[email] Exception sending customer status update:", err?.message || err);
    }
  }

  // 2. Send admin status update notification (isolated)
  let adminResult = { ok: false, message: "Failed to send admin status notification" };
  try {
    adminResult = await sendAdminOrderStatusNotification({
      ...emailParams,
      customerEmail: params.customerEmail || "Not provided",
    });
  } catch (err: any) {
    console.error("[email] Exception sending admin status update notification:", err?.message || err);
  }

  const ok = (customerResult.ok || !isValidEmail(params.customerEmail)) && adminResult.ok;
  return {
    ok,
    message: ok ? "Order status update notifications sent." : "One or more status notifications encountered an issue.",
    customerResult,
    adminResult,
  };
}

/**
 * 3. Legacy unified order email — kept for backward compatibility with /api/notify/order
 *    Now sends BOTH customer confirmation AND admin notification separately with error isolation.
 *    FROM: order@saweracollection.com
 */
export async function sendOrderEmail(params: {
  orderId: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  shippingAddress: string;
  paymentMethod?: string;
  items: OrderItemSummary[];
  subtotal?: number;
  discountAmount?: number;
  couponCode?: string;
  totalAmount: number;
  dateTime: string;
  status: OrderActionType;
}): Promise<{ ok: boolean; message: string }> {
  const transporter = getTransporter();
  if (!transporter) {
    console.warn("[email] SMTP credentials not configured. Order email skipped.");
    return { ok: false, message: "SMTP credentials not configured" };
  }

  const emailParams = {
    ...params,
    customerEmail: params.customerEmail || "",
    subtotal: params.subtotal ?? params.totalAmount,
    discountAmount: params.discountAmount ?? 0,
  };

  // Send customer confirmation (isolated)
  let customerResult = { ok: false, message: "No valid customer email" };
  if (params.customerEmail && isValidEmail(params.customerEmail)) {
    try {
      customerResult = await sendOrderConfirmationToCustomer({
        ...emailParams,
        customerEmail: params.customerEmail,
      });
    } catch (err: any) {
      console.error("[email] Exception sending customer confirmation:", err?.message || err);
    }
  }

  // Send admin notification (isolated, regardless of customer email outcome)
  let adminResult = { ok: false, message: "Failed to send admin notification" };
  const isNewOrder = !params.status || params.status === "Placed";
  try {
    if (isNewOrder) {
      adminResult = await sendAdminOrderNotification({
        ...emailParams,
        customerEmail: params.customerEmail || "Not provided",
      });
    } else {
      adminResult = await sendAdminOrderStatusNotification({
        ...emailParams,
        customerEmail: params.customerEmail || "Not provided",
      });
    }
  } catch (err: any) {
    console.error("[email] Exception sending admin notification:", err?.message || err);
  }

  const bothOk = (customerResult.ok || !isValidEmail(params.customerEmail)) && adminResult.ok;
  return {
    ok: bothOk,
    message: bothOk ? "Order notification emails sent." : "One or more order emails encountered an issue.",
  };
}

/**
 * 4. Send Visitor Session Summary Email
 *    Sent TO a4rehman.ai1@gmail.com
 */
export async function sendSessionSummaryEmail(
  data: SessionSummaryData
): Promise<{ ok: boolean; message: string }> {
  // Allow disabling via explicit env var if ever needed, but active by default
  if (process.env.SEND_VISITOR_SESSION_EMAIL === "false") {
    return { ok: true, message: "Visitor session summary email is disabled." };
  }

  const transporter = getTransporter();
  if (!transporter) {
    console.warn("[email] SMTP not configured. Session summary email skipped.");
    return { ok: false, message: "SMTP not configured" };
  }

  try {
    const { subject, html } = buildSessionSummaryTemplate(data);

    await transporter.sendMail({
      from: `"${FROM_NAME} Intelligence" <${ORDERS_EMAIL}>`,
      to: SESSION_SUMMARY_EMAIL,
      subject,
      html,
    });

    console.info(`[email] Session summary email sent for session: ${data.sessionId} to ${SESSION_SUMMARY_EMAIL}`);
    return { ok: true, message: "Session summary email dispatched." };
  } catch (err: any) {
    console.error("[email] Failed to send session summary email:", err?.message || err);
    return { ok: false, message: "Failed to send session summary email." };
  }
}

/**
 * 5. Send Important Event Real-Time Alert Email
 *    Sent TO raowaqar127@gmail.com
 */
export async function sendImportantEventAlert(params: {
  eventTitle: string;
  eventType: "CHECKOUT_STARTED" | "HIGH_VALUE_CART" | "ADD_TO_CART" | "PURCHASE" | "SYSTEM_ALERT";
  details: Record<string, string | number | undefined | null>;
  sessionId?: string;
}): Promise<{ ok: boolean; message: string }> {
  const transporter = getTransporter();
  if (!transporter) {
    return { ok: false, message: "SMTP not configured" };
  }

  try {
    const { subject, html } = buildImportantEventAlertTemplate(params);

    await transporter.sendMail({
      from: `"${FROM_NAME} Alerts" <${ORDERS_EMAIL}>`,
      to: ANALYTICS_ALERT_EMAIL,
      subject,
      html,
    });

    console.info(`[email] Event alert sent: ${params.eventTitle}`);
    return { ok: true, message: "Event alert sent." };
  } catch (err: any) {
    console.error("[email] Failed to send event alert email:", err?.message || err);
    return { ok: false, message: "Failed to send event alert email." };
  }
}

/**
 * 6. Send Customer Support Inquiry Email
 *    FROM: support@saweracollection.com
 *    TO:   support@saweracollection.com + raowaqar127@gmail.com
 *    Reply-To: customer's email
 */
export async function sendSupportEmail(data: {
  name: string;
  email: string;
  phone?: string;
  message: string;
  dateTime: string;
}): Promise<{ ok: boolean; message: string; messageId?: string }> {
  const transporter = getSupportTransporter();
  const { subject, html } = buildContactNotificationTemplate(data);
  const recipients = Array.from(new Set([SUPPORT_EMAIL, ANALYTICS_ALERT_EMAIL].filter(Boolean))).join(", ");
  const emailType = "contact_inquiry";

  if (!transporter) {
    const msg = "SMTP not configured";
    await recordEmailLog({
      orderId: null,
      customerName: data.name,
      recipient: recipients,
      emailType,
      subject,
      status: "Failed",
      errorMessage: msg,
      metadata: { data },
    });
    return { ok: false, message: msg };
  }

  try {
    const info = await transporter.sendMail({
      from: `"${FROM_NAME} Support" <${SUPPORT_EMAIL}>`,
      to: recipients,
      replyTo: isValidEmail(data.email) ? data.email : SUPPORT_EMAIL,
      subject,
      html,
    });

    console.info(`[email] Support inquiry email sent from ${data.name} to ${recipients}`);
    await recordEmailLog({
      orderId: null,
      customerName: data.name,
      recipient: recipients,
      emailType,
      subject,
      status: "Sent",
      messageId: info.messageId,
      providerResponse: info.response,
      metadata: { data },
    });
    return { ok: true, message: "Your message has been sent. We'll get back to you shortly.", messageId: info.messageId };
  } catch (err: any) {
    const errorMsg = err?.message || String(err);
    console.error("[email] Failed to send support email:", errorMsg);
    await recordEmailLog({
      orderId: null,
      customerName: data.name,
      recipient: recipients,
      emailType,
      subject,
      status: "Failed",
      errorMessage: errorMsg,
      metadata: { data },
    });
    return { ok: false, message: "Failed to send support email." };
  }
}
