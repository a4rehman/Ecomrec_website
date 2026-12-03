import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import type { Product } from "@/data/products";
import { listProducts, normalizeCategory, productWriteData, safeDatabaseMessage, toProduct } from "@/lib/product-service";
import { getProductPricing } from "@/lib/pricing";
import { requireAdminSession } from "@/lib/admin-session";
import { prisma } from "@/lib/db";
import { validateOrigin, validateCsrfToken, CSRF_HEADER_NAME } from "@/lib/csrf";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function errorResponse(error: unknown, action: "load" | "save") {
  console.error(`Product ${action} failed:`, error);
  return NextResponse.json(
    { ok: false, error: `Failed to ${action} product`, message: safeDatabaseMessage(error) },
    { status: 500 },
  );
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const slug = searchParams.get("slug");
    const includeUnpublished = searchParams.get("includeUnpublished") === "true";
    if (includeUnpublished && !requireAdminSession(request)) {
      return NextResponse.json({ ok: false, message: "Administrator authentication is required." }, { status: 401 });
    }
    const products = await listProducts(includeUnpublished);
    if (slug) {
      const product = products.find((item) => item.slug === slug);
      return product
        ? NextResponse.json({ ok: true, product })
        : NextResponse.json({ ok: false, message: "Product not found" }, { status: 404 });
    }
    const normCat = category ? normalizeCategory(category) : "all";
    const filtered = normCat !== "all"
      ? (normCat === "trending"
          ? products.filter((item) => item.rating >= 4.8 || item.badge === "Bestseller")
          : (normCat === "sale"
              ? products.filter((item) =>
                  getProductPricing(item).isOnSale ||
                  item.badge?.toLowerCase() === "sale" ||
                  (Array.isArray(item.tags) && item.tags.some((t) => t.toLowerCase() === "sale")) ||
                  normalizeCategory(item.category) === "sale"
                )
              : products.filter((item) => normalizeCategory(item.category) === normCat)))
      : products;
    // The Hostinger database is geographically distant from some Vercel
    // regions. Cache public catalog reads at the edge so customers never wait
    // on that connection; product writes still invalidate the server cache.
    return NextResponse.json(
      { ok: true, products: filtered },
      { headers: includeUnpublished ? {} : { "Cache-Control": "public, max-age=0, s-maxage=60, stale-while-revalidate=600" } },
    );
  } catch (error) {
    return errorResponse(error, "load");
  }
}

export async function POST(request: NextRequest) {
  try {
    // CSRF: Validate Origin/Referer
    if (!validateOrigin(request)) {
      return NextResponse.json({ ok: false, message: "Untrusted origin." }, { status: 403 });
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
      return NextResponse.json({ ok: false, message: "Administrator authentication is required." }, { status: 401 });
    }
    const body = await request.json() as Partial<Product>;
    if (!body.name || !body.description || !body.price || body.price <= 0) {
      return NextResponse.json({ ok: false, error: "Invalid product", message: "Name, description, and a valid price are required." }, { status: 400 });
    }
    const baseSlug = (body.slug || body.name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    if (!baseSlug) return NextResponse.json({ ok: false, error: "Invalid product", message: "A valid product name is required." }, { status: 400 });

    const existing = await prisma.product.findUnique({ where: { slug: baseSlug } });
    const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-6)}` : baseSlug;
    const productInput: Omit<Product, "id"> = {
      slug, name: body.name, category: body.category || "Luxury Lawn", brand: body.brand || "Sawera Collection",
      price: Number(body.price), compareAt: body.compareAt, rating: Number(body.rating || 5), reviews: Number(body.reviews || 1),
      badge: body.badge, colors: Array.isArray(body.colors) ? body.colors : [],
      sizes: Array.isArray(body.sizes) && body.sizes.length ? body.sizes : ["M", "L"],
      images: Array.isArray(body.images) && body.images.length ? body.images : ["/images/hero_lawn.png"],
      description: body.description, fabric: body.fabric || "Pure Lawn", stock: Number(body.stock ?? 10),
      salePrice: body.salePrice, saleEnd: body.saleEnd,
      status: body.status === "draft" ? "draft" : "published",
      isActive: body.isActive ?? true,
      publishedAt: body.publishedAt,
      tags: Array.isArray(body.tags) ? body.tags : undefined,
      showSaleBadge: body.showSaleBadge,
    };
    const created = await prisma.product.create({ data: productWriteData(productInput) });
    revalidateTag("products");
    revalidatePath("/sitemap.xml");
    return NextResponse.json({ ok: true, product: toProduct(created) }, { status: 201 });
  } catch (error) {
    return errorResponse(error, "save");
  }
}
