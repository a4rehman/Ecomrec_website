/**
 * Backward compatibility proxy for existing email references.
 * Routes all traffic through src/lib/email/mailer.ts
 */

import {
  sendOrderEmail,
  sendSupportEmail,
  sendOrderStatusEmail,
  OrderItemSummary,
} from "@/lib/email/mailer";
import { prisma } from "@/lib/db";
import {
  ContactNotificationData,
  EmailSendResult,
  OrderActionType,
  OrderNotificationData,
} from "@/types/email";

export async function sendOrderNotification(data: OrderNotificationData): Promise<EmailSendResult> {
  const res = await sendOrderEmail({
    orderId: data.orderId,
    customerName: data.customerName,
    customerPhone: data.customerPhone,
    customerEmail: data.customerEmail,
    shippingAddress: data.shippingAddress,
    items: data.products.map((p) => ({
      productName: p.productName,
      quantity: p.quantity,
      size: p.size,
      color: p.color,
      unitPrice: p.unitPrice,
      lineTotal: p.lineTotal,
    })),
    totalAmount: data.totalAmount,
    dateTime: data.dateTime || new Date().toLocaleString("en-PK", { timeZone: "Asia/Karachi" }),
    status: data.actionType || "Placed",
  });

  return {
    ok: res.ok,
    message: res.message,
  };
}

export async function sendOrderStatusUpdateNotification(params: {
  customerEmail: string;
  customerName: string;
  orderId: string;
  status: OrderActionType | string;
  customerPhone?: string;
  shippingAddress?: string;
  city?: string;
  zip?: string;
  paymentMethod?: string;
  items?: OrderItemSummary[];
  totalAmount?: number;
}): Promise<EmailSendResult> {
  let orderData = {
    customerPhone: params.customerPhone || "",
    shippingAddress: params.shippingAddress || "",
    city: params.city,
    zip: params.zip,
    paymentMethod: params.paymentMethod,
    items: params.items || [],
    totalAmount: params.totalAmount || 0,
  };

  // If items or totalAmount are missing, fetch authoritative persisted order from DB
  if (orderData.items.length === 0 || orderData.totalAmount === 0) {
    try {
      const persisted = await prisma.order.findUnique({
        where: { id: params.orderId },
        include: { items: true },
      });
      if (persisted) {
        orderData = {
          customerPhone: persisted.phone || orderData.customerPhone,
          shippingAddress: persisted.address || orderData.shippingAddress,
          city: persisted.city || orderData.city,
          zip: persisted.zip || orderData.zip,
          paymentMethod: persisted.method || orderData.paymentMethod,
          items: (persisted.items || []).map((item) => ({
            productName: item.productName,
            quantity: item.qty,
            size: item.size || undefined,
            color: item.color || undefined,
            unitPrice: item.unitPrice,
            lineTotal: item.unitPrice * item.qty,
          })),
          totalAmount: persisted.total,
        };
      } else {
        console.warn(`[email] Order #${params.orderId} not found in DB during status update notification.`);
      }
    } catch (err) {
      console.error(`[email] Failed to fetch authoritative order #${params.orderId} for notification:`, err);
    }
  }

  const res = await sendOrderStatusEmail({
    orderId: params.orderId,
    customerName: params.customerName,
    customerPhone: orderData.customerPhone,
    customerEmail: params.customerEmail,
    shippingAddress: orderData.shippingAddress,
    city: orderData.city,
    zip: orderData.zip,
    paymentMethod: orderData.paymentMethod,
    items: orderData.items,
    totalAmount: orderData.totalAmount,
    dateTime: new Date().toLocaleString("en-PK", { timeZone: "Asia/Karachi" }),
    status: (params.status as OrderActionType) || "Processing",
  });

  return {
    ok: res.ok,
    message: res.message,
  };
}

export async function sendContactNotification(data: ContactNotificationData): Promise<EmailSendResult> {
  const res = await sendSupportEmail({
    name: data.name,
    email: data.email,
    phone: data.phone,
    message: data.message,
    dateTime: data.dateTime || new Date().toLocaleString("en-PK", { timeZone: "Asia/Karachi" }),
  });

  return {
    ok: res.ok,
    message: res.message,
  };
}
