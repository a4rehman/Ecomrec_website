import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/admin-session";
import { validateOrigin, validateCsrfToken, CSRF_HEADER_NAME } from "@/lib/csrf";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    // CSRF: Validate Origin/Referer
    if (!validateOrigin(_request)) {
      return NextResponse.json({ ok: false, message: "Untrusted origin." }, { status: 403 });
    }

    // CSRF: Validate token for admin mutations
    const token = _request.headers.get(CSRF_HEADER_NAME);
    if (!validateCsrfToken(_request, token)) {
      return NextResponse.json(
        { ok: false, message: "Invalid or missing CSRF token." },
        { status: 403 }
      );
    }

    if (!requireAdminSession(_request)) {
      return NextResponse.json({ ok: false, message: "Administrator authentication is required." }, { status: 401 });
    }

    const { id } = await params;

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      return NextResponse.json({ ok: false, message: "User not found" }, { status: 404 });
    }

    if (user.role === "admin") {
      return NextResponse.json({ ok: false, message: "Cannot delete an administrator account." }, { status: 400 });
    }

    await prisma.passwordResetOtp.deleteMany({ where: { email: user.email } });
    await prisma.user.delete({ where: { id } });

    return NextResponse.json({ ok: true, message: "User deleted successfully" }, { status: 200 });
  } catch (error: any) {
    console.error("User delete error:", error);
    return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
  }
}
