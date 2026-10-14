/**
 * Branded HTML email templates for Sawera Collection.
 *
 * Templates:
 *  1. buildOrderConfirmationTemplate    — Customer confirmation (from order@saweracollection.com)
 *  2. buildAdminOrderNotificationTemplate — Owner new order alert (to raowaqar127@gmail.com)
 *  2b. buildAdminOrderStatusUpdateTemplate — Owner status update alert (to raowaqar127@gmail.com)
 *  3. buildContactNotificationTemplate  — Support inquiry (from support@saweracollection.com)
 *  4. buildSessionSummaryTemplate       — Visitor analytics (to raowaqar127@gmail.com)
 *  5. buildImportantEventAlertTemplate  — Real-time event alerts (to raowaqar127@gmail.com)
 */

export interface OrderItemSummary {
  productName: string;
  quantity: number;
  unitPrice?: number;
  lineTotal?: number;
  size?: string;
  color?: string;
}

export interface SessionSummaryData {
  sessionId: string;
  userId?: string | null;
  startedAt: string;
  lastActivityAt: string;
  durationFormatted: string;
  trafficSource: string;
  referrer?: string | null;
  utmCampaign?: string | null;
  deviceType: string;
  browser: string;
  operatingSystem: string;
  screenSize: string;
  location: string;
  landingPage: string;
  exitPage: string;
  pagesVisited: string[];
  productsViewed: string[];
  eventsCount: number;
  hadCartActivity: boolean;
  hadCheckout: boolean;
  hadPurchase: boolean;
}

// ---------------------------------------------------------------------------
// Shared design tokens
// ---------------------------------------------------------------------------

const BRAND_COLOR = "#8c5356";
const BRAND_BG = "#fdf8f7";

const BRAND_HEADER = `
  <div style="text-align: center; margin-bottom: 24px;">
    <h1 style="font-family: Georgia, serif; font-size: 26px; margin: 0; color: #1a1a1a; letter-spacing: 2px;">SAWERA COLLECTION</h1>
    <p style="color: ${BRAND_COLOR}; font-size: 11px; letter-spacing: 2px; text-transform: uppercase; margin-top: 4px; font-weight: 600;">Made for Her. Inspired by Grace</p>
  </div>
  <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
`;

const BRAND_FOOTER = `
  <hr style="border: none; border-top: 1px solid #eee; margin: 30px 0 16px 0;" />
  <div style="text-align: center; font-size: 11px; color: #999; line-height: 1.6;">
    <p style="margin: 0;">Sawera Collection &bull; Lahore, Punjab, Pakistan</p>
    <p style="margin: 4px 0 0 0;">
      WhatsApp: <a href="https://wa.me/923066378857" style="color: ${BRAND_COLOR}; text-decoration: none;">+92 306 6378857</a>
      &nbsp;|&nbsp;
      <a href="https://www.saweracollection.com" style="color: ${BRAND_COLOR}; text-decoration: none;">saweracollection.com</a>
    </p>
  </div>
`;

function buildItemsTable(items: OrderItemSummary[]): string {
  if (!items || items.length === 0) {
    return `
      <table style="width:100%;border-collapse:collapse;margin-bottom:12px;">
        <tbody>
          <tr>
            <td style="padding:14px;text-align:center;color:#64748b;font-size:13px;font-style:italic;background:#fafafa;border:1px dashed #cbd5e1;border-radius:6px;">
              Order items on file (see order total below)
            </td>
          </tr>
        </tbody>
      </table>`;
  }
  const rows = items
    .map((item) => {
      const variant = [item.color, item.size].filter(Boolean).join(" / ");
      const variantCell = variant
        ? `<div style="font-size:11px;color:#888;margin-top:2px;">${variant}</div>`
        : "";
      const price = item.lineTotal
        ? `Rs. ${item.lineTotal.toLocaleString("en-PK")}`
        : item.unitPrice
        ? `Rs. ${(item.unitPrice * item.quantity).toLocaleString("en-PK")}`
        : "";
      return `
        <tr>
          <td style="padding:10px 8px;border-bottom:1px solid #f0e8e8;font-size:13px;">
            <strong>${item.productName}</strong>${variantCell}
          </td>
          <td style="padding:10px 8px;border-bottom:1px solid #f0e8e8;font-size:13px;text-align:center;color:#555;">
            &times; ${item.quantity}
          </td>
          <td style="padding:10px 8px;border-bottom:1px solid #f0e8e8;font-size:13px;text-align:right;font-weight:600;">
            ${price}
          </td>
        </tr>`;
    })
    .join("");

  return `
    <table style="width:100%;border-collapse:collapse;margin-bottom:4px;">
      <thead>
        <tr style="background:${BRAND_BG};">
          <th style="padding:8px;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:${BRAND_COLOR};text-align:left;border-bottom:2px solid #e8d8d8;">Product</th>
          <th style="padding:8px;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:${BRAND_COLOR};text-align:center;border-bottom:2px solid #e8d8d8;">Qty</th>
          <th style="padding:8px;font-size:11px;text-transform:uppercase;letter-spacing:1px;color:${BRAND_COLOR};text-align:right;border-bottom:2px solid #e8d8d8;">Total</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

// ---------------------------------------------------------------------------

import { OrderActionType } from "@/types/email";

// ---------------------------------------------------------------------------
// 1. Customer Order Confirmation Email
// ---------------------------------------------------------------------------

export function buildOrderConfirmationTemplate(params: {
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
}): { subject: string; html: string } {
  const isPlaced = params.status === "Placed" || !params.status;

  const subject = isPlaced
    ? `🛍️ Order Confirmation #${params.orderId} — Sawera Collection`
    : `📦 Order #${params.orderId} Update: ${params.status} — Sawera Collection`;

  const fullAddress = [params.shippingAddress, params.city, params.zip].filter(Boolean).join(", ");
  const paymentDisplay = params.paymentMethod
    ? params.paymentMethod.toLowerCase().includes("cod") || params.paymentMethod.toLowerCase().includes("cash")
      ? "Cash on Delivery (COD)"
      : params.paymentMethod
    : "Cash on Delivery (COD)";

  const discountRow =
    params.discountAmount && params.discountAmount > 0
      ? `<tr>
          <td style="padding:6px 0;color:#888;font-size:13px;">Discount${params.couponCode ? ` (${params.couponCode})` : ""}:</td>
          <td style="padding:6px 0;text-align:right;color:#16a34a;font-weight:600;font-size:13px;">- Rs. ${params.discountAmount.toLocaleString("en-PK")}</td>
         </tr>`
      : "";

  const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;color:#222;max-width:620px;margin:0 auto;padding:28px 20px;border:1px solid #eaeaea;border-radius:12px;background:#ffffff;">
      ${BRAND_HEADER}

      <div style="background:${BRAND_BG};border-left:4px solid ${BRAND_COLOR};padding:16px 20px;border-radius:6px;margin-bottom:24px;">
        <h3 style="margin:0 0 6px 0;color:${BRAND_COLOR};font-size:17px;">
          ${isPlaced ? "Order Confirmed! 🎉" : `Status: ${params.status}`}
        </h3>
        <p style="margin:0;font-size:14px;color:#444;">
          Dear <strong>${params.customerName}</strong>,
          ${isPlaced
            ? " thank you for shopping with Sawera Collection! Your order has been placed and is being processed."
            : ` your order status has been updated to <strong>${params.status}</strong>.`
          }
        </p>
      </div>

      <!-- Order Details -->
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:13px;">
        <tr>
          <td style="padding:7px 0;color:#777;">Order Number:</td>
          <td style="padding:7px 0;font-weight:bold;text-align:right;">#${params.orderId}</td>
        </tr>
        <tr>
          <td style="padding:7px 0;color:#777;">Order Date:</td>
          <td style="padding:7px 0;text-align:right;">${params.dateTime}</td>
        </tr>
        <tr>
          <td style="padding:7px 0;color:#777;">Your Name:</td>
          <td style="padding:7px 0;text-align:right;">${params.customerName}</td>
        </tr>
        <tr>
          <td style="padding:7px 0;color:#777;">Your Email:</td>
          <td style="padding:7px 0;text-align:right;">${params.customerEmail}</td>
        </tr>
        <tr>
          <td style="padding:7px 0;color:#777;">Phone:</td>
          <td style="padding:7px 0;text-align:right;">${params.customerPhone}</td>
        </tr>
        <tr>
          <td style="padding:7px 0;color:#777;">Payment Method:</td>
          <td style="padding:7px 0;text-align:right;font-weight:500;">${paymentDisplay}</td>
        </tr>
        <tr>
          <td style="padding:7px 0;color:#777;">Order Status:</td>
          <td style="padding:7px 0;text-align:right;font-weight:600;color:${BRAND_COLOR};">${params.status || "Processing"}</td>
        </tr>
      </table>

      <!-- Shipping Address -->
      <div style="margin-bottom:20px;padding:14px;background:#fafafa;border-radius:6px;border:1px solid #f0e8e8;">
        <h4 style="margin:0 0 8px 0;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:${BRAND_COLOR};">Shipping Address</h4>
        <p style="margin:0;font-size:13px;color:#444;line-height:1.6;">${fullAddress}</p>
      </div>

      <!-- Ordered Items -->
      <div style="margin-bottom:20px;">
        <h4 style="margin:0 0 12px 0;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:${BRAND_COLOR};">Your Order</h4>
        ${buildItemsTable(params.items)}
      </div>

      <!-- Totals -->
      <table style="width:100%;border-collapse:collapse;margin-bottom:24px;font-size:13px;">
        <tr>
          <td style="padding:6px 0;color:#888;">Subtotal:</td>
          <td style="padding:6px 0;text-align:right;">Rs. ${params.subtotal.toLocaleString("en-PK")}</td>
        </tr>
        ${discountRow}
        <tr>
          <td style="padding:6px 0;color:#888;">Shipping:</td>
          <td style="padding:6px 0;text-align:right;color:#16a34a;font-weight:600;">FREE</td>
        </tr>
        <tr style="border-top:2px solid #1a1a1a;">
          <td style="padding:10px 0 6px 0;font-weight:700;font-size:15px;">Grand Total:</td>
          <td style="padding:10px 0 6px 0;text-align:right;font-size:20px;font-weight:bold;color:${BRAND_COLOR};">Rs. ${params.totalAmount.toLocaleString("en-PK")}</td>
        </tr>
      </table>

      <!-- Next Steps -->
      <div style="background:${BRAND_BG};padding:14px 18px;border-radius:6px;font-size:13px;color:#555;margin-bottom:20px;">
        <p style="margin:0 0 6px 0;font-weight:600;color:#1a1a1a;">What happens next?</p>
        <p style="margin:0;line-height:1.7;">
          Our team will review your order and reach out on WhatsApp or the phone number you provided for delivery confirmation.
          Standard delivery takes <strong>2&ndash;4 business days</strong> across Pakistan.
        </p>
        <p style="margin:8px 0 0 0;">
          Questions? Contact us:
          <a href="https://wa.me/923066378857" style="color:${BRAND_COLOR};font-weight:600;">WhatsApp +92 306 6378857</a>
          or <a href="mailto:support@saweracollection.com" style="color:${BRAND_COLOR};">support@saweracollection.com</a>
        </p>
      </div>

      ${BRAND_FOOTER}
    </div>
  `;

  return { subject, html };
}

// ---------------------------------------------------------------------------

export function getAdminStatusActionWord(status?: string): string {
  if (!status) return "PROCESSING";
  const s = status.trim().toLowerCase();
  if (s === "return" || s === "returned") return "RETURNED";
  if (s === "cancel" || s === "cancelled" || s === "canceled") return "CANCELLED";
  if (s === "ship" || s === "shipped") return "SHIPPED";
  if (s === "deliver" || s === "delivered") return "DELIVERED";
  if (s === "process" || s === "processing") return "PROCESSING";
  if (s === "replace" || s === "replacement") return "REPLACEMENT";
  return status.trim().toUpperCase();
}

/**
 * 2b. Admin / Owner Order Status Update Email (to raowaqar127@gmail.com)
 *     Dispatched whenever an existing order's status changes (Processing, Shipped, Delivered, Cancelled, Returned, etc.)
 */
export function buildAdminOrderStatusUpdateTemplate(params: {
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
}): { subject: string; html: string } {
  const actionWord = getAdminStatusActionWord(params.status);
  const subject = `ORDER ${actionWord} #${params.orderId} — Rs. ${params.totalAmount.toLocaleString("en-PK")} — Sawera Collection`;
  const fullAddress = [params.shippingAddress, params.city, params.zip].filter(Boolean).join(", ") || "Not provided";
  const paymentDisplay = params.paymentMethod
    ? params.paymentMethod.toLowerCase().includes("cod") || params.paymentMethod.toLowerCase().includes("cash")
      ? "Cash on Delivery (COD)"
      : params.paymentMethod
    : "Cash on Delivery (COD)";
  const adminOrderUrl = "https://www.saweracollection.com/admin";

  const statusLower = (params.status || "").toLowerCase();
  let bannerBg = "#fef3c7";
  let bannerBorder = "#d97706";
  let bannerText = "#b45309";
  let bannerIcon = "⏳";

  if (statusLower.includes("cancel") || statusLower.includes("return")) {
    bannerBg = "#fee2e2";
    bannerBorder = "#ef4444";
    bannerText = "#b91c1c";
    bannerIcon = statusLower.includes("return") ? "↩️" : "❌";
  } else if (statusLower.includes("ship")) {
    bannerBg = "#e0f2fe";
    bannerBorder = "#0284c7";
    bannerText = "#0369a1";
    bannerIcon = "🚚";
  } else if (statusLower.includes("deliver")) {
    bannerBg = "#dcfce7";
    bannerBorder = "#16a34a";
    bannerText = "#15803d";
    bannerIcon = "✅";
  } else if (statusLower.includes("replace")) {
    bannerBg = "#f3e8ff";
    bannerBorder = "#a855f7";
    bannerText = "#7e22ce";
    bannerIcon = "🔄";
  }

  const discountRow =
    params.discountAmount && params.discountAmount > 0
      ? `<tr>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;">Discount${params.couponCode ? ` (${params.couponCode})` : ""}:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-weight:600;color:#16a34a;font-size:13px;">- Rs. ${params.discountAmount.toLocaleString("en-PK")}</td>
         </tr>`
      : "";

  const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;color:#1e293b;max-width:640px;margin:0 auto;padding:24px 20px;border:1px solid #e2e8f0;border-radius:12px;background:#ffffff;">
      ${BRAND_HEADER}

      <!-- Status Alert Banner -->
      <div style="background:${bannerBg};border-left:5px solid ${bannerBorder};padding:14px 20px;border-radius:6px;margin-bottom:20px;">
        <h2 style="margin:0;font-family:Georgia,serif;font-size:20px;color:${bannerText};">
          ${bannerIcon} Order Status Updated: ${actionWord}
        </h2>
        <p style="margin:4px 0 0 0;font-size:13px;color:#475569;">
          Order <strong>#${params.orderId}</strong> status has been updated to <strong>${params.status}</strong> on ${params.dateTime}
        </p>
      </div>

      <!-- Customer Details -->
      <h4 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:${BRAND_COLOR};">Customer Details</h4>
      <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">
        <tr>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;width:35%;">Name:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-weight:600;font-size:13px;">${params.customerName || "Customer"}</td>
        </tr>
        <tr style="background:#f8fafc;">
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;">Email:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-size:13px;">
            ${params.customerEmail ? `<a href="mailto:${params.customerEmail}" style="color:${BRAND_COLOR};">${params.customerEmail}</a>` : "Not provided"}
          </td>
        </tr>
        <tr>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;">Phone / WhatsApp:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-weight:600;font-size:13px;">
            ${params.customerPhone ? `<a href="https://wa.me/${params.customerPhone.replace(/\D/g, "")}" style="color:#16a34a;">${params.customerPhone}</a>` : "Not provided"}
          </td>
        </tr>
        <tr style="background:#f8fafc;">
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;">Shipping Address:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-size:13px;">${fullAddress}</td>
        </tr>
        <tr>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;">Payment Method:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-weight:600;font-size:13px;color:${BRAND_COLOR};">${paymentDisplay}</td>
        </tr>
        <tr style="background:#f8fafc;">
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;">Current Status:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-weight:700;font-size:13px;color:${bannerText};">${params.status}</td>
        </tr>
      </table>

      <!-- Order Items -->
      <h4 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:${BRAND_COLOR};">Ordered Products</h4>
      ${buildItemsTable(params.items)}

      <!-- Totals -->
      <table style="width:100%;border-collapse:collapse;margin:16px 0 20px 0;">
        <tr>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;">Subtotal:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-size:13px;text-align:right;">Rs. ${params.subtotal.toLocaleString("en-PK")}</td>
        </tr>
        ${discountRow}
        <tr>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;">Shipping:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-size:13px;text-align:right;color:#16a34a;font-weight:600;">FREE</td>
        </tr>
        <tr style="background:#fdf8f7;">
          <td style="padding:10px 12px;border:2px solid #1a1a1a;font-weight:700;font-size:15px;">ORIGINAL ORDER TOTAL:</td>
          <td style="padding:10px 12px;border:2px solid #1a1a1a;font-weight:bold;font-size:18px;color:${BRAND_COLOR};text-align:right;">Rs. ${params.totalAmount.toLocaleString("en-PK")}</td>
        </tr>
      </table>

      <!-- Admin CTA -->
      <div style="text-align:center;margin-bottom:20px;">
        <a href="${adminOrderUrl}" style="display:inline-block;background:${BRAND_COLOR};color:#fff;padding:12px 32px;border-radius:6px;text-decoration:none;font-weight:600;font-size:13px;letter-spacing:1px;">
          View in Admin Panel
        </a>
      </div>

      <p style="margin:0;font-size:11px;color:#94a3b8;text-align:center;">
        Sawera Collection &bull; Order Management System &bull; ${params.dateTime}
      </p>
    </div>
  `;

  return { subject, html };
}

// 2. Admin / Owner Order Notification Email (to raowaqar127@gmail.com)
// ---------------------------------------------------------------------------

export function buildAdminOrderNotificationTemplate(params: {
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
}): { subject: string; html: string } {
  // Safety guard: if called for an existing order status update, route to status update template!
  if (params.status && params.status !== "Placed") {
    return buildAdminOrderStatusUpdateTemplate(params);
  }

  const subject = `🛒 NEW ORDER #${params.orderId} — Rs. ${params.totalAmount.toLocaleString("en-PK")} — Sawera Collection`;
  const fullAddress = [params.shippingAddress, params.city, params.zip].filter(Boolean).join(", ");
  const paymentDisplay = params.paymentMethod || "COD";
  const adminOrderUrl = `https://www.saweracollection.com/admin`;

  const discountRow =
    params.discountAmount && params.discountAmount > 0
      ? `<tr>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;">Discount${params.couponCode ? ` (${params.couponCode})` : ""}:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-weight:600;color:#16a34a;font-size:13px;">- Rs. ${params.discountAmount.toLocaleString("en-PK")}</td>
         </tr>`
      : "";

  const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;color:#1e293b;max-width:640px;margin:0 auto;padding:24px 20px;border:1px solid #e2e8f0;border-radius:12px;background:#ffffff;">

      <!-- Alert Banner -->
      <div style="background:#${params.status === "Placed" ? "dcfce7" : "fdf8f7"};border-left:5px solid ${params.status === "Placed" ? "#16a34a" : BRAND_COLOR};padding:14px 20px;border-radius:6px;margin-bottom:20px;">
        <h2 style="margin:0;font-family:Georgia,serif;font-size:20px;color:#0f172a;">🛒 New Order Received!</h2>
        <p style="margin:4px 0 0 0;font-size:13px;color:#555;">
          Order <strong>#${params.orderId}</strong> placed at ${params.dateTime}
        </p>
      </div>

      <!-- Customer Details -->
      <h4 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:${BRAND_COLOR};">Customer Details</h4>
      <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">
        <tr>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;">Name:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-weight:600;font-size:13px;">${params.customerName}</td>
        </tr>
        <tr style="background:#f8fafc;">
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;">Email:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-size:13px;">
            <a href="mailto:${params.customerEmail}" style="color:${BRAND_COLOR};">${params.customerEmail}</a>
          </td>
        </tr>
        <tr>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;">Phone / WhatsApp:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-weight:600;font-size:13px;">
            <a href="https://wa.me/${params.customerPhone.replace(/\D/g, "")}" style="color:#16a34a;">${params.customerPhone}</a>
          </td>
        </tr>
        <tr style="background:#f8fafc;">
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;">Shipping Address:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-size:13px;">${fullAddress}</td>
        </tr>
        <tr>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;">Payment Method:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-weight:600;font-size:13px;color:${BRAND_COLOR};">${paymentDisplay}</td>
        </tr>
      </table>

      <!-- Order Items -->
      <h4 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:${BRAND_COLOR};">Ordered Products</h4>
      ${buildItemsTable(params.items)}

      <!-- Totals -->
      <table style="width:100%;border-collapse:collapse;margin:16px 0 20px 0;">
        <tr>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;">Subtotal:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-size:13px;text-align:right;">Rs. ${params.subtotal.toLocaleString("en-PK")}</td>
        </tr>
        ${discountRow}
        <tr>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;font-size:13px;">Shipping:</td>
          <td style="padding:6px 12px;border:1px solid #e2e8f0;font-size:13px;text-align:right;color:#16a34a;font-weight:600;">FREE</td>
        </tr>
        <tr style="background:#fdf8f7;">
          <td style="padding:10px 12px;border:2px solid #1a1a1a;font-weight:700;font-size:15px;">GRAND TOTAL:</td>
          <td style="padding:10px 12px;border:2px solid #1a1a1a;font-weight:bold;font-size:18px;color:${BRAND_COLOR};text-align:right;">Rs. ${params.totalAmount.toLocaleString("en-PK")}</td>
        </tr>
      </table>

      <!-- Admin CTA -->
      <div style="text-align:center;margin-bottom:20px;">
        <a href="${adminOrderUrl}" style="display:inline-block;background:${BRAND_COLOR};color:#fff;padding:12px 32px;border-radius:6px;text-decoration:none;font-weight:600;font-size:13px;letter-spacing:1px;">
          View in Admin Panel
        </a>
      </div>

      <p style="margin:0;font-size:11px;color:#94a3b8;text-align:center;">
        Sawera Collection &bull; Order Management System &bull; ${params.dateTime}
      </p>
    </div>
  `;

  return { subject, html };
}

// ---------------------------------------------------------------------------
// 3. Contact / Support Inquiry Email (from support@saweracollection.com)
// ---------------------------------------------------------------------------

export function buildContactNotificationTemplate(data: {
  name: string;
  email: string;
  phone?: string;
  message: string;
  dateTime: string;
}): { subject: string; html: string } {
  const subject = `💬 New Support Message from ${data.name} — Sawera Collection`;
  const html = `
    <div style="font-family:Arial,sans-serif;color:#222;max-width:560px;margin:0 auto;padding:28px 20px;border:1px solid #eaeaea;border-radius:10px;">
      ${BRAND_HEADER}
      <h3 style="margin:0 0 12px 0;color:${BRAND_COLOR};">New Customer Support Inquiry</h3>
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:13px;">
        <tr><td style="padding:7px 0;color:#777;width:120px;">Name:</td><td style="padding:7px 0;font-weight:600;">${data.name}</td></tr>
        <tr style="background:#fafafa;"><td style="padding:7px 0;color:#777;">Email:</td><td style="padding:7px 0;"><a href="mailto:${data.email}" style="color:${BRAND_COLOR};">${data.email}</a></td></tr>
        <tr><td style="padding:7px 0;color:#777;">Phone:</td><td style="padding:7px 0;">${data.phone || "Not provided"}</td></tr>
        <tr style="background:#fafafa;"><td style="padding:7px 0;color:#777;">Received:</td><td style="padding:7px 0;">${data.dateTime}</td></tr>
      </table>

      <div style="background:${BRAND_BG};border-left:3px solid ${BRAND_COLOR};padding:14px 18px;border-radius:4px;line-height:1.6;margin:20px 0;">
        <p style="margin:0 0 6px 0;font-weight:600;font-size:12px;text-transform:uppercase;color:${BRAND_COLOR};">Message:</p>
        <p style="margin:0;color:#333;font-size:14px;white-space:pre-line;">${data.message}</p>
      </div>

      <p style="font-size:13px;color:#555;margin:0;">
        Reply directly to this email to respond to the customer, or write to
        <a href="mailto:${data.email}" style="color:${BRAND_COLOR};">${data.email}</a>.
      </p>

      ${BRAND_FOOTER}
    </div>
  `;

  return { subject, html };
}

// ---------------------------------------------------------------------------
// 4. Visitor Session Summary Email (to raowaqar127@gmail.com)
// ---------------------------------------------------------------------------

export function buildSessionSummaryTemplate(data: SessionSummaryData): { subject: string; html: string } {
  const subject = `🟣 Visitor Session — Sawera Collection — ${data.location || "Pakistan"} [${data.durationFormatted}]`;

  const pagesList =
    data.pagesVisited.length > 0
      ? data.pagesVisited.map((p) => `<li style="padding:2px 0;"><code>${p}</code></li>`).join("")
      : "<li>Home</li>";

  const productsList =
    data.productsViewed.length > 0
      ? data.productsViewed.map((p) => `<li style="padding:2px 0;"><strong>${p}</strong></li>`).join("")
      : "<li>None</li>";

  const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;color:#1e293b;max-width:620px;margin:0 auto;padding:24px 20px;border:1px solid #e2e8f0;border-radius:12px;background:#ffffff;">
      <div style="border-bottom:2px solid ${BRAND_COLOR};padding-bottom:14px;margin-bottom:20px;">
        <h2 style="margin:0;font-family:Georgia,serif;font-size:20px;color:#0f172a;">Visitor Session Summary</h2>
        <p style="margin:4px 0 0 0;font-size:12px;color:#64748b;">Session: ${data.sessionId}</p>
      </div>

      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:13px;">
        <tr style="background:#f8fafc;">
          <td style="padding:8px 12px;border:1px solid #e2e8f0;color:#64748b;">Duration:</td>
          <td style="padding:8px 12px;border:1px solid #e2e8f0;font-weight:bold;color:#0f172a;">${data.durationFormatted}</td>
          <td style="padding:8px 12px;border:1px solid #e2e8f0;color:#64748b;">Traffic Source:</td>
          <td style="padding:8px 12px;border:1px solid #e2e8f0;font-weight:bold;color:${BRAND_COLOR};">${data.trafficSource}</td>
        </tr>
        <tr>
          <td style="padding:8px 12px;border:1px solid #e2e8f0;color:#64748b;">Device &amp; OS:</td>
          <td style="padding:8px 12px;border:1px solid #e2e8f0;">${data.deviceType} (${data.operatingSystem})</td>
          <td style="padding:8px 12px;border:1px solid #e2e8f0;color:#64748b;">Browser:</td>
          <td style="padding:8px 12px;border:1px solid #e2e8f0;">${data.browser} &bull; ${data.screenSize}</td>
        </tr>
        <tr style="background:#f8fafc;">
          <td style="padding:8px 12px;border:1px solid #e2e8f0;color:#64748b;">Location:</td>
          <td style="padding:8px 12px;border:1px solid #e2e8f0;font-weight:500;">${data.location || "Pakistan"}</td>
          <td style="padding:8px 12px;border:1px solid #e2e8f0;color:#64748b;">Total Events:</td>
          <td style="padding:8px 12px;border:1px solid #e2e8f0;font-weight:bold;">${data.eventsCount}</td>
        </tr>
      </table>

      <div style="background:${BRAND_BG};border:1px solid #f2dfdf;border-radius:8px;padding:14px;margin-bottom:20px;">
        <h4 style="margin:0 0 10px 0;font-size:12px;text-transform:uppercase;letter-spacing:1px;color:${BRAND_COLOR};">Funnel Actions</h4>
        <div>
          <span style="display:inline-block;margin:4px 6px 4px 0;padding:4px 10px;border-radius:4px;font-size:12px;font-weight:600;background:${data.hadCartActivity ? "#dcfce7;color:#15803d" : "#f1f5f9;color:#94a3b8"};">
            ${data.hadCartActivity ? "✓ Added to Cart" : "✗ No Cart"}
          </span>
          <span style="display:inline-block;margin:4px 6px 4px 0;padding:4px 10px;border-radius:4px;font-size:12px;font-weight:600;background:${data.hadCheckout ? "#dbeafe;color:#1d4ed8" : "#f1f5f9;color:#94a3b8"};">
            ${data.hadCheckout ? "✓ Checkout Started" : "✗ No Checkout"}
          </span>
          <span style="display:inline-block;margin:4px 0;padding:4px 10px;border-radius:4px;font-size:12px;font-weight:600;background:${data.hadPurchase ? "#dcfce7;color:#15803d" : "#f1f5f9;color:#94a3b8"};">
            ${data.hadPurchase ? "🎉 PURCHASE COMPLETED" : "✗ No Purchase"}
          </span>
        </div>
      </div>

      <div style="margin-bottom:16px;">
        <h4 style="margin:0 0 6px 0;font-size:12px;text-transform:uppercase;color:#64748b;">Pages Visited:</h4>
        <ul style="margin:0;padding-left:20px;font-size:12px;color:#334155;line-height:1.6;">${pagesList}</ul>
      </div>

      <div style="margin-bottom:16px;">
        <h4 style="margin:0 0 6px 0;font-size:12px;text-transform:uppercase;color:#64748b;">Products Viewed:</h4>
        <ul style="margin:0;padding-left:20px;font-size:12px;color:#334155;line-height:1.6;">${productsList}</ul>
      </div>

      <table style="width:100%;font-size:12px;color:#64748b;margin-top:20px;border-top:1px solid #e2e8f0;padding-top:12px;">
        <tr>
          <td><strong>Landing:</strong> ${data.landingPage || "/"}</td>
          <td style="text-align:right;"><strong>Exit:</strong> ${data.exitPage || "/"}</td>
        </tr>
        <tr>
          <td><strong>Started:</strong> ${data.startedAt}</td>
          <td style="text-align:right;"><strong>Ended:</strong> ${data.lastActivityAt}</td>
        </tr>
      </table>
    </div>
  `;

  return { subject, html };
}

// ---------------------------------------------------------------------------
// 5. Real-Time Event Alert (to raowaqar127@gmail.com)
// ---------------------------------------------------------------------------

export function buildImportantEventAlertTemplate(params: {
  eventTitle: string;
  eventType: "CHECKOUT_STARTED" | "HIGH_VALUE_CART" | "ADD_TO_CART" | "PURCHASE" | "SYSTEM_ALERT";
  details: Record<string, string | number | undefined | null>;
  sessionId?: string;
}): { subject: string; html: string } {
  const subject = `⚡ [ALERT] ${params.eventTitle} — Sawera Collection`;

  const detailsRows = Object.entries(params.details)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(
      ([k, v]) => `
      <tr>
        <td style="padding:6px 12px;border:1px solid #e2e8f0;color:#64748b;text-transform:capitalize;font-size:13px;">${k.replace(/([A-Z])/g, " $1")}:</td>
        <td style="padding:6px 12px;border:1px solid #e2e8f0;font-weight:600;color:#0f172a;font-size:13px;">${v}</td>
      </tr>
    `
    )
    .join("");

  const html = `
    <div style="font-family:'Segoe UI',Arial,sans-serif;color:#1e293b;max-width:540px;margin:0 auto;padding:24px 20px;border:1px solid #e2e8f0;border-radius:12px;background:#ffffff;">
      <h3 style="margin:0 0 6px 0;color:${BRAND_COLOR};font-size:18px;">⚡ ${params.eventTitle}</h3>
      <p style="margin:0 0 16px 0;font-size:12px;color:#64748b;">
        Timestamp: ${new Date().toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}
        ${params.sessionId ? ` &bull; Session: ${params.sessionId}` : ""}
      </p>

      <table style="width:100%;border-collapse:collapse;margin-bottom:16px;">
        ${detailsRows}
      </table>

      <p style="margin:0;font-size:11px;color:#94a3b8;text-align:center;">
        Sawera Collection Real-Time Monitoring
      </p>
    </div>
  `;

  return { subject, html };
}
