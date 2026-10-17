import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { sendOrderStatusEmail, OrderItemSummary } from "@/lib/email/mailer";
import { requireAdminSession } from "@/lib/admin-session";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    if (!id || typeof id !== "string") {
      return NextResponse.json({ ok: false, message: "Valid Order ID is required." }, { status: 400 });
    }

    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!order) {
      return NextResponse.json({ ok: false, message: `Order #${id} not found.` }, { status: 404 });
    }

    // Security: Only admin or the customer who placed the order can view details
    const isAdmin = requireAdminSession(request);
    const { searchParams } = new URL(request.url);
    const clientEmail = searchParams.get("email");

    if (!isAdmin && (!clientEmail || clientEmail.toLowerCase() !== order.email.toLowerCase())) {
      return NextResponse.json({ ok: false, message: "Unauthorized access to order details." }, { status: 401 });
    }

    // Enrich items with image and SKU if available from product catalog
    const productIds = Array.from(new Set(order.items.map((i) => i.productId).filter(Boolean)));
    const productMap = new Map<string, { image?: string; sku?: string }>();

    if (productIds.length > 0) {
      try {
        const matchedProducts = await prisma.product.findMany({
          where: {
            OR: [
              { id: { in: productIds } },
              { slug: { in: productIds } }
            ]
          },
          select: { id: true, slug: true, images: true, sku: true },
        });

        for (const p of matchedProducts) {
          let firstImg: string | undefined;
          try {
            const parsed = JSON.parse(p.images);
            if (Array.isArray(parsed) && parsed.length > 0) firstImg = parsed[0];
          } catch {
            if (p.images && typeof p.images === "string") {
              firstImg = p.images.split(",")[0]?.trim();
            }
          }
          if (p.id) productMap.set(p.id, { image: firstImg, sku: p.sku || undefined });
          if (p.slug) productMap.set(p.slug, { image: firstImg, sku: p.sku || undefined });
        }
      } catch {
        // Fallback gracefully
      }
    }

    const formattedOrder = {
      id: order.id,
      name: order.name,
      email: order.email,
      address: order.address,
      city: order.city,
      zip: order.zip,
      phone: order.phone,
      total: order.total,
      status: order.status,
      date: order.date,
      method: order.method || "cod",
      createdAt: order.createdAt,
      items: order.items.map((item) => {
        const enrich = productMap.get(item.productId);
        return {
          id: item.productId,
          productId: item.productId,
          name: item.productName,
          productName: item.productName,
          qty: item.qty,
          quantity: item.qty,
          size: item.size || undefined,
          color: item.color || undefined,
          price: item.unitPrice,
          unitPrice: item.unitPrice,
          lineTotal: (item.unitPrice ?? 0) * item.qty,
          image: enrich?.image,
          sku: enrich?.sku,
        };
      }),
    };

    return NextResponse.json({ ok: true, order: formattedOrder }, { status: 200 });
  } catch (error: any) {
    console.error("Order detail fetch error:", error);
    return NextResponse.json({ ok: false, message: "Failed to load order details." }, { status: 500 });
  }
}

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

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!requireAdminSession(request)) {
      return NextResponse.json({ ok: false, message: "Administrator authentication is required." }, { status: 401 });
    }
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
