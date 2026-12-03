import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession, getSessionUser } from "@/lib/admin-session";
import { validateOrigin } from "@/lib/csrf";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";
export const revalidate = 0;

const ACTIVE_COUPONS: Record<string, number> = {
  SAWERA15: 15,
  WELCOME10: 10
};

export async function POST(request: NextRequest) {
  try {
    // CSRF: Validate Origin/Referer for state-changing requests
    if (!validateOrigin(request)) {
      return NextResponse.json({ ok: false, message: "Untrusted origin." }, { status: 403 });
    }

    // Rate limit: 10 requests per minute per IP for order creation
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "local";
    const rateLimit = checkRateLimit(`order-create:${ip}`, 10, 60 * 1000);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { ok: false, message: `Too many order attempts. Try again in ${rateLimit.retryAfterSeconds} seconds.` },
        { status: 429 }
      );
    }

    const body = await request.json();
    const { id, name, email, address, city, zip, phone, status, date, items, method, couponCode } = body;

    if (!name || !email || !address || !city || !phone) {
      return NextResponse.json({ ok: false, message: "Missing required customer or shipping details." }, { status: 400 });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ ok: false, message: "Order must contain at least one item." }, { status: 400 });
    }

    // 1. Authoritative server-side product lookup from the live production database.
    //    The client is never trusted for pricing or availability.
    let calculatedSubtotal = 0;
    const validatedItems: {
      productId: string;
      productName: string;
      qty: number;
      size: string | null;
      color: string | null;
      unitPrice: number;
    }[] = [];

    for (const item of items) {
      const productId: string = item.id || "";
      if (!productId) {
        return NextResponse.json(
          { ok: false, message: "One or more cart items are missing a product ID." },
          { status: 400 }
        );
      }

      // Query the live database — never use static catalog or client-supplied price.
      let dbProduct: {
        id: string; name: string; price: number; salePrice: number | null;
        status: string; isActive: boolean;
      } | null = null;

      try {
        dbProduct = await prisma.product.findFirst({
          where: {
            OR: [{ id: productId }, { slug: productId }],
            status: "published",
            isActive: true,
          },
          select: { id: true, name: true, price: true, salePrice: true, status: true, isActive: true },
        });
      } catch (dbLookupError) {
        console.error("Product DB lookup failed during order creation:", dbLookupError);
        return NextResponse.json(
          { ok: false, message: "We could not verify your order right now. Please try again in a moment." },
          { status: 503 }
        );
      }

      if (!dbProduct) {
        return NextResponse.json(
          { ok: false, message: `One or more products in your cart are no longer available. Please refresh the page and try again.` },
          { status: 400 }
        );
      }

      const unitPrice =
        typeof dbProduct.salePrice === "number" && dbProduct.salePrice > 0
          ? dbProduct.salePrice
          : Number(dbProduct.price);
      const qty = Math.max(1, Number(item.qty) || 1);

      calculatedSubtotal += unitPrice * qty;
      validatedItems.push({
        productId: dbProduct.id,
        productName: dbProduct.name,
        qty,
        size: item.size || null,
        color: item.color || null,
        unitPrice,
      });
    }

    // 2. Authoritative server-side coupon calculation.
    let discountAmount = 0;
    if (couponCode && typeof couponCode === "string") {
      const normalizedCode = couponCode.trim().toUpperCase();
      const percent = ACTIVE_COUPONS[normalizedCode];
      if (percent) {
        discountAmount = Math.round((calculatedSubtotal * percent) / 100);
      }
    }

    const calculatedGrandTotal = Math.max(0, calculatedSubtotal - discountAmount);
    const orderId = id || `SAW-${Math.floor(100000 + Math.random() * 900000)}`;

    // 3. Persist to production database. If the DB is unavailable, return an
    //    honest error — never fake a successful order that does not exist.
    try {
      const order = await prisma.order.create({
        data: {
          id: orderId,
          name: name.trim(),
          email: email.trim().toLowerCase(),
          address: address.trim(),
          city: city.trim(),
          zip: (zip || "").trim(),
          phone: phone.trim(),
          total: calculatedGrandTotal,
          status: status || "Processing",
          method: method || "cod",
          date: date || new Date().toLocaleDateString(),
          items: { create: validatedItems },
        },
        include: { items: true },
      });

      return NextResponse.json({ ok: true, order, total: calculatedGrandTotal }, { status: 201 });
    } catch (dbError: any) {
      console.error("Order DB write failed:", dbError?.message || dbError);
      // Return 503 — the order was NOT recorded. The client must NOT show a success state.
      return NextResponse.json(
        { ok: false, message: "We could not record your order right now due to a temporary issue. Please try again. You have NOT been charged." },
        { status: 503 }
      );
    }
  } catch (error: any) {
    console.error("Order API request error:", error);
    return NextResponse.json({ ok: false, message: "Invalid order request payload." }, { status: 400 });
  }
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userEmail = searchParams.get("email");

    // Identify the authenticated user from a trusted server-side session
    const sessionUser = await getSessionUser(request);
    if (!sessionUser) {
      return NextResponse.json(
        { ok: false, message: "Authentication is required." },
        { status: 401 }
      );
    }

    const isAdmin = sessionUser.role === "admin";

    // No email filter: only admins may retrieve all orders
    if (!userEmail) {
      if (!isAdmin) {
        return NextResponse.json(
          { ok: false, message: "Administrator authentication is required." },
          { status: 403 }
        );
      }
    } else {
      // Email filter: admins may look up any customer's orders;
      // customers may only look up their own orders.
      if (!isAdmin && sessionUser.email.toLowerCase() !== userEmail.toLowerCase()) {
        return NextResponse.json(
          { ok: false, message: "You can only view your own orders." },
          { status: 403 }
        );
      }
    }

    const whereCondition = userEmail ? { email: userEmail.toLowerCase() } : {};

    try {
      const orders = await prisma.order.findMany({
        where: whereCondition,
        orderBy: { createdAt: "desc" },
        include: { items: true },
      });

      // Collect product IDs to enrich thumbnail images and SKU in a single efficient query
      const productIds = Array.from(
        new Set(orders.flatMap((o) => o.items.map((i) => i.productId)).filter(Boolean))
      );
      const productMap = new Map<string, { image?: string; sku?: string }>();

      if (productIds.length > 0) {
        try {
          const matchedProducts = await prisma.product.findMany({
            where: {
              OR: [
                { id: { in: productIds } },
                { slug: { in: productIds } },
              ],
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
          // If enrichment fails, proceed with the authoritative stored order-item records
        }
      }

      const formattedOrders = orders.map((o) => ({
        id: o.id,
        name: o.name,
        email: o.email,
        address: o.address,
        city: o.city,
        zip: o.zip,
        phone: o.phone,
        total: o.total,
        status: o.status,
        date: o.date,
        method: o.method || "cod",
        createdAt: o.createdAt,
        items: o.items.map((item) => {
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
      }));

      return NextResponse.json({ ok: true, orders: formattedOrders }, { status: 200 });
    } catch (dbError) {
      console.error("Database fetch failed:", dbError instanceof Error ? dbError.message : String(dbError));
      return NextResponse.json({ ok: false, message: "Database unavailable" }, { status: 503 });
    }
  } catch (error: any) {
    console.error("Order fetch API error:", error);
    return NextResponse.json({ ok: false, message: "Failed to retrieve orders." }, { status: 500 });
  }
}

