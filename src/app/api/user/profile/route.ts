import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { normalizeEmail } from "@/lib/auth-validation";
import { getSessionUser } from "@/lib/admin-session";
import { validateOrigin, validateCsrfToken, CSRF_HEADER_NAME } from "@/lib/csrf";

// admin@saweracollection.com does NOT exist as a Hostinger mailbox and will
// cause 550 bounce errors. The real admin is provisioned in the database.
// The constant below is kept only for reference during migration — the runtime
// path that depended on it has been removed.

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    const sessionUser = await getSessionUser(request);
    if (!sessionUser) {
      return NextResponse.json({ ok: false, message: "Authentication is required." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const email = normalizeEmail(searchParams.get("email") || "");

    if (!email) {
      return NextResponse.json({ ok: false, message: "Email parameter required" }, { status: 400 });
    }

    // Only permit access to the authenticated user's own profile
    if (email.toLowerCase() !== sessionUser.email.toLowerCase()) {
      return NextResponse.json({ ok: false, message: "You can only view your own profile." }, { status: 403 });
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        address: true,
        city: true,
        zip: true,
        createdAt: true
      }
    });

    // Legacy first-run check removed: admin@saweracollection.com does not exist
    // as a Hostinger mailbox. Admin must be provisioned in the database directly.

    if (!user) {
      return NextResponse.json({ ok: false, message: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, user }, { status: 200 });
  } catch (error: any) {
    console.error("Fetch profile error:", error);
    return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    // CSRF: Validate Origin/Referer
    if (!validateOrigin(request)) {
      return NextResponse.json({ ok: false, message: "Untrusted origin." }, { status: 403 });
    }

    // CSRF: Validate token for user mutations
    const token = request.headers.get(CSRF_HEADER_NAME);
    if (!validateCsrfToken(request, token)) {
      return NextResponse.json(
        { ok: false, message: "Invalid or missing CSRF token." },
        { status: 403 }
      );
    }

    const sessionUser = await getSessionUser(request);
    if (!sessionUser) {
      return NextResponse.json({ ok: false, message: "Authentication is required." }, { status: 401 });
    }

    const body = await request.json();
    const { email, name, phone, address, city, zip } = body;

    if (!email) {
      return NextResponse.json({ ok: false, message: "Email required" }, { status: 400 });
    }

    // Only permit modification of the authenticated user's own profile
    if (email.toLowerCase() !== sessionUser.email.toLowerCase()) {
      return NextResponse.json({ ok: false, message: "You can only modify your own profile." }, { status: 403 });
    }

    const updatedUser = await prisma.user.update({
      where: { email },
      data: {
        ...(name && { name }),
        ...(phone !== undefined && { phone }),
        ...(address !== undefined && { address }),
        ...(city !== undefined && { city }),
        ...(zip !== undefined && { zip })
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        address: true,
        city: true,
        zip: true
      }
    });

    return NextResponse.json({ ok: true, user: updatedUser }, { status: 200 });
  } catch (error: any) {
    console.error("Update profile error:", error);
    return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
  }
}
