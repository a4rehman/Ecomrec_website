import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { isValidEmail, normalizeEmail } from "@/lib/auth-validation";
import { checkRateLimit } from "@/lib/rate-limit";
import { ApiResponse, AuthUser } from "@/types/auth";
import { adminSessionCookieName, createAdminSession, sessionCookieOptions } from "@/lib/admin-session";
import { validateOrigin } from "@/lib/csrf";

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "local";
  const rateLimit = checkRateLimit(`login:${ip}`, 20, 15 * 60 * 1000);

  if (!rateLimit.allowed) {
    return NextResponse.json<ApiResponse>(
      { ok: false, message: `Too many login attempts. Try again in ${rateLimit.retryAfterSeconds} seconds.` },
      { status: 429 }
    );
  }

  // CSRF: Validate Origin/Referer for state-changing requests
  if (!validateOrigin(request)) {
    return NextResponse.json<ApiResponse>({ ok: false, message: "Untrusted origin." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const email = normalizeEmail(String(body.email || ""));
    const password = String(body.password || "");

    if (!isValidEmail(email) || !password) {
      return NextResponse.json<ApiResponse>({ ok: false, message: "Email and password are required." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return NextResponse.json<ApiResponse>({ ok: false, message: "Invalid email or password." }, { status: 401 });
    }

    if (!user.emailVerified) {
      return NextResponse.json<ApiResponse>(
        { ok: false, message: "Please verify your email first. A verification code has been sent to your inbox.", data: { needsVerification: true, email: user.email } as any },
        { status: 403 }
      );
    }

    const response = NextResponse.json<ApiResponse<AuthUser>>({
      ok: true,
      message: "Logged in successfully.",
      data: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role as any
      }
    });
    response.cookies.set(adminSessionCookieName, createAdminSession(user), sessionCookieOptions());
    return response;
  } catch (error) {
    console.error("Login failed:", error);
    return NextResponse.json<ApiResponse>({ ok: false, message: "Login failed. Please try again." }, { status: 500 });
  }
}
