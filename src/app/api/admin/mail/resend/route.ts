import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/admin-session";
import {
  sendOrderConfirmationToCustomer,
  sendAdminOrderStatusNotification,
  OrderItemSummary,
} from "@/lib/email/mailer";
import type { OrderActionType } from "@/types/email";
import { validateOrigin, validateCsrfToken, CSRF_HEADER_NAME } from "@/lib/csrf";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function POST(request: NextRequest) {
  try {
    // CSRF: Validate Origin/Referer
    if (!validateOrigin(request)) {
      return NextResponse.json(
        { ok: false, message: "Untrusted origin." },
        { status: 403 }
      );
    }

    // CSRF: Validate token for admin mutations
    const token = request.headers.get(CSRF_HEADER_NAME);
    if (!validateCsrfToken(request, token)) {
      return NextResponse.json(
        { ok: false, message: "Invalid or missing CSRF token." },
        { status: 403 }
      );
    }

    if (!requireAdminSession(request)) {
      return NextResponse.json(
        { ok: false, message: "Administrator authentication is required." },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { emailLogId, orderId, recipientType } = body;

    let targetOrderId = orderId;
    let targetType = recipientType || "customer";

    // 1. If emailLogId is provided, look up the original log
    if (emailLogId) {
      const log = await prisma.emailLog.findUnique({
        where: { id: emailLogId },
      });
      if (log) {
        targetOrderId = log.orderId || targetOrderId;
        if (log.emailType.includes("admin")) {
          targetType = "admin";
        } else {
          targetType = "customer";
        }
      }
    }

    if (!targetOrderId) {
      return NextResponse.json(
        { ok: false, message: "No Order ID associated with this email record." },
        { status: 400 }
      );
    }

    // 2. Load authoritative order from database with preserved historical items
    const order = await prisma.order.findUnique({
      where: { id: targetOrderId },
      include: { items: true },
    });

    if (!order) {
      return NextResponse.json(
        { ok: false, message: `Order #${targetOrderId} was not found in database.` },
        { status: 404 }
      );
    }

    const orderItems: OrderItemSummary[] = (order.items || []).map((i) => ({
      productName: i.productName,
      quantity: i.qty,
      size: i.size || undefined,
      color: i.color || undefined,
      unitPrice: i.unitPrice,
      lineTotal: i.unitPrice * i.qty,
    }));

    const calculatedSubtotal = orderItems.reduce(
      (sum, item) => sum + (item.lineTotal || (item.unitPrice || 0) * item.quantity),
      0
    ) || order.total;

    const dateTime = new Date().toLocaleString("en-PK", { timeZone: "Asia/Karachi" });

    let sendResult: { ok: boolean; message: string; messageId?: string };

    if (targetType === "admin") {
      sendResult = await sendAdminOrderStatusNotification({
        orderId: order.id,
        customerName: order.name,
        customerEmail: order.email,
        customerPhone: order.phone,
        shippingAddress: order.address,
        city: order.city,
        zip: order.zip,
        paymentMethod: order.method,
        items: orderItems,
        subtotal: calculatedSubtotal,
        totalAmount: order.total,
        dateTime,
        status: (order.status as OrderActionType) || "Processing",
      });
    } else {
      if (!order.email) {
        return NextResponse.json(
          { ok: false, message: "Customer email is not provided on this order." },
          { status: 400 }
        );
      }

      sendResult = await sendOrderConfirmationToCustomer({
        orderId: order.id,
        customerName: order.name,
        customerEmail: order.email,
        customerPhone: order.phone,
        shippingAddress: order.address,
        city: order.city,
        zip: order.zip,
        paymentMethod: order.method,
        items: orderItems,
        subtotal: calculatedSubtotal,
        totalAmount: order.total,
        dateTime,
        status: (order.status as OrderActionType) || "Processing",
      });
    }

    if (!sendResult.ok) {
      return NextResponse.json(
        { ok: false, message: sendResult.message || "Email resend attempt failed." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      message: `Email successfully resent to ${targetType === "admin" ? "Store Administrator" : order.email}.`,
      messageId: sendResult.messageId,
    });
  } catch (err: any) {
    console.error("[admin-mail-resend] Resend error:", err);
    return NextResponse.json(
      { ok: false, message: "Failed to resend email." },
      { status: 500 }
    );
  }
}
