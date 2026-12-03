import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { validatePassword, normalizeEmail } from "@/lib/auth-validation";
import { getSessionUser } from "@/lib/admin-session";
import { validateOrigin, validateCsrfToken, CSRF_HEADER_NAME } from "@/lib/csrf";

export async function POST(request: NextRequest) {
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
    const email = normalizeEmail(String(body.email || ""));
    const { currentPassword, newPassword } = body;

    if (!email || !currentPassword || !newPassword) {
      return NextResponse.json({ ok: false, message: "All fields are required" }, { status: 400 });
    }

    // Only permit password change for the authenticated user's own account
    if (email.toLowerCase() !== sessionUser.email.toLowerCase()) {
      return NextResponse.json({ ok: false, message: "You can only change your own password." }, { status: 403 });
    }

    const passwordErr = validatePassword(newPassword);
    if (passwordErr) {
      return NextResponse.json({ ok: false, message: passwordErr }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email } });

    if (!user) {
      return NextResponse.json({ ok: false, message: "User account not found in database." }, { status: 404 });
    }

    const match = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!match) {
      return NextResponse.json({ ok: false, message: "Current password is incorrect" }, { status: 400 });
    }

    const newHash = await bcrypt.hash(newPassword, 12);
    await prisma.user.update({
      where: { email },
      data: { passwordHash: newHash }
    });

    return NextResponse.json({ ok: true, message: "Password changed successfully" }, { status: 200 });
  } catch (error: any) {
    console.error("Change password error:", error);
    return NextResponse.json({ ok: false, message: error.message }, { status: 500 });
  }
}
