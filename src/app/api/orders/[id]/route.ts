import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sendOrderStatusEmail, OrderItemSummary } from "@/lib/email/mailer";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { status } = body;

    if (!status || typeof status !== "string") {
      return NextResponse.json({ ok: false, message: "Valid status string is required." }, { status: 400 });
    }

    const trimmedStatus = status.trim();

    // 1. Fetch authoritative persisted order with items before updating
    const existingOrder = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!existingOrder) {
      return NextResponse.json({ ok: false, message: `Order #${id} not found.` }, { status: 404 });
    }

    // 2. Duplicate prevention: Do not send another status notification when persisted status did not change
    if (existingOrder.status === trimmedStatus) {
      console.info(`[orders] Order #${id} status is already '${trimmedStatus}'. Skipping duplicate email notification.`);
      return NextResponse.json({ ok: true, order: existingOrder, unchanged: true }, { status: 200 });
    }

    // 3. Update order status in database
    const updatedOrder = await prisma.order.update({
      where: { id },
      data: { status: trimmedStatus },
      include: { items: true },
    });

    // 4. Map authoritative order items and calculate totals
    const orderItems: OrderItemSummary[] = (updatedOrder.items || []).map((item) => ({
      productName: item.productName,
      quantity: item.qty,
      size: item.size || undefined,
      color: item.color || undefined,
      unitPrice: (item.unitPrice ?? 0),
      lineTotal: (item.unitPrice ?? 0) * item.qty,
    }));

    const calculatedSubtotal = orderItems.reduce(
      (sum, item) => sum + (item.lineTotal || ((item.unitPrice ?? 0) * item.quantity)),
      0
    );

    // 5. Send status update notifications to customer and admin (isolated from DB commit)
    try {
      await sendOrderStatusEmail({
        orderId: updatedOrder.id,
        customerName: updatedOrder.name,
        customerEmail: updatedOrder.email,
        customerPhone: updatedOrder.phone,
        shippingAddress: updatedOrder.address,
        city: updatedOrder.city,
        zip: updatedOrder.zip,
        paymentMethod: updatedOrder.method,
        items: orderItems,
        subtotal: calculatedSubtotal || updatedOrder.total,
        totalAmount: updatedOrder.total,
        status: updatedOrder.status,
        dateTime: new Date().toLocaleString("en-PK", { timeZone: "Asia/Karachi" }),
      });
    } catch (notifyErr: any) {
      console.error(`[orders] Failed to send status update notification for #${id}:`, notifyErr?.message || notifyErr);
    }

    return NextResponse.json({ ok: true, order: updatedOrder }, { status: 200 });
  } catch (error: any) {
    console.error("Order status update error:", error);
    return NextResponse.json({ ok: false, message: error.message || "Failed to update order status." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;

    const existingOrder = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });

    if (existingOrder) {
      const orderItems: OrderItemSummary[] = (existingOrder.items || []).map((item) => ({
        productName: item.productName,
        quantity: item.qty,
        size: item.size || undefined,
        color: item.color || undefined,
        unitPrice: (item.unitPrice ?? 0),
        lineTotal: (item.unitPrice ?? 0) * item.qty,
      }));

      const calculatedSubtotal = orderItems.reduce(
        (sum, item) => sum + (item.lineTotal || ((item.unitPrice ?? 0) * item.quantity)),
        0
      );

      // Notify customer and admin of order cancellation before deletion
      try {
        await sendOrderStatusEmail({
          orderId: existingOrder.id,
          customerName: existingOrder.name,
          customerEmail: existingOrder.email,
          customerPhone: existingOrder.phone,
          shippingAddress: existingOrder.address,
          city: existingOrder.city,
          zip: existingOrder.zip,
          paymentMethod: existingOrder.method,
          items: orderItems,
          subtotal: calculatedSubtotal || existingOrder.total,
          totalAmount: existingOrder.total,
          status: "Cancelled",
          dateTime: new Date().toLocaleString("en-PK", { timeZone: "Asia/Karachi" }),
        });
      } catch (notifyErr: any) {
        console.error(`[orders] Failed to send cancellation notification for #${id}:`, notifyErr?.message || notifyErr);
      }

      await prisma.order.delete({
        where: { id },
      });
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (error: any) {
    console.error("Order delete error:", error);
    return NextResponse.json({ ok: false, message: error.message || "Failed to delete order." }, { status: 500 });
  }
}
