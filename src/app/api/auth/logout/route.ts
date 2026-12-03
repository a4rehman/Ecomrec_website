import { NextRequest, NextResponse } from "next/server";
import { adminSessionCookieName, sessionCookieOptions } from "@/lib/admin-session";
import { validateOrigin } from "@/lib/csrf";

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) {
    return NextResponse.json({ ok: false, message: "Untrusted origin." }, { status: 403 });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(adminSessionCookieName, "", { ...sessionCookieOptions(), maxAge: 0 });
  return response;
}
