import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/admin-session";
import { 
  listAdminSliders, 
  revalidateHomeSliderCache, 
  serializeSlideDescription 
} from "@/lib/slider-service";
import { validateOrigin, validateCsrfToken, CSRF_HEADER_NAME } from "@/lib/csrf";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    if (!requireAdminSession(request)) {
      return NextResponse.json({ ok: false, message: "Administrator authentication is required." }, { status: 401 });
    }

    const sliders = await listAdminSliders();
    return NextResponse.json({ ok: true, sliders });
  } catch (error) {
    console.error("GET /api/admin/home-sliders failed:", error);
    return NextResponse.json({ ok: false, message: "Failed to load home sliders" }, { status: 500 });
  }
}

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
      return NextResponse.json({ ok: false, message: "Administrator authentication is required." }, { status: 401 });
    }

    const body = await request.json();
    const { sliders } = body;

    if (!Array.isArray(sliders)) {
      return NextResponse.json({ ok: false, message: "Sliders must be an array." }, { status: 400 });
    }

    // Validate any non-custom product IDs against the database
    const productIds = sliders
      .map((s) => s.productId)
      .filter((id) => id && typeof id === "string" && id !== "custom");

    if (productIds.length > 0) {
      try {
        const existingProducts = await prisma.product.findMany({
          where: { id: { in: productIds } },
          select: { id: true },
        });
        const validIds = new Set(existingProducts.map((p) => p.id));
        for (const s of sliders) {
          if (s.productId && s.productId !== "custom" && !validIds.has(s.productId)) {
            // Soft-fallback to custom if product was deleted
            s.productId = "custom";
          }
        }
      } catch (dbErr) {
        console.warn("Product verification warning (proceeding with fallback):", dbErr);
      }
    }

    // Replace all slider configurations in a single transaction
    await prisma.$transaction(async (tx) => {
      await tx.homeSlider.deleteMany({});

      if (sliders.length > 0) {
        await tx.homeSlider.createMany({
          data: sliders.map((s, index) => {
            const serializedDesc = serializeSlideDescription(
              s.description,
              s.mobileImage,
              s.ctaUrl
            );

            return {
              id: s.id && s.id.length > 10 && !s.id.startsWith("temp-") ? s.id : undefined,
              productId: s.productId && String(s.productId).trim() ? String(s.productId).trim() : "custom",
              selectedImage: s.selectedImage ? String(s.selectedImage).trim() : null,
              sliderOrder: typeof s.sliderOrder === "number" ? s.sliderOrder : index + 1,
              tagline: s.tagline ? String(s.tagline).trim() : null,
              title: s.title ? String(s.title).trim() : null,
              description: serializedDesc,
              ctaText: s.ctaText ? String(s.ctaText).trim() : null,
              ratingText: s.ratingText ? String(s.ratingText).trim() : null,
              objectPosition: s.objectPosition ? String(s.objectPosition).trim() : null,
              isActive: s.isActive !== false,
            };
          }),
        });
      }
    });

    await revalidateHomeSliderCache();

    const updatedSliders = await listAdminSliders();
    return NextResponse.json({
      ok: true,
      message: "Homepage hero slider updated successfully!",
      sliders: updatedSliders,
    });
  } catch (error) {
    console.error("POST /api/admin/home-sliders failed:", error);
    return NextResponse.json({ 
      ok: false, 
      message: error instanceof Error ? error.message : "Failed to save home sliders." 
    }, { status: 500 });
  }
}
