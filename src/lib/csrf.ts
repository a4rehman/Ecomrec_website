import { createHmac, timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

const CSRF_SECRET = process.env.CSRF_SECRET;
const CSRF_TOKEN_NAME = "csrf_token";
const CSRF_HEADER_NAME = "x-csrf-token";
const CSRF_COOKIE_OPTIONS = {
  httpOnly: false,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 7, // 7 days
};

// Trusted application origins for Origin/Referer validation
const TRUSTED_ORIGINS = [
  "https://saweracollection.com",
  "https://www.saweracollection.com",
  "http://localhost:3000",
];

function isTrustedOrigin(origin: string | null): boolean {
  if (!origin) return false;
  try {
    const url = new URL(origin);
    return TRUSTED_ORIGINS.includes(url.origin);
  } catch {
    return false;
  }
}

/**
 * Validates the Origin or Referer header against trusted origins.
 * Returns true if the request is from a trusted origin or same-origin.
 */
export function validateOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (origin && isTrustedOrigin(origin)) return true;

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const url = new URL(referer);
      if (isTrustedOrigin(url.origin)) return true;
    } catch {
      // Invalid referer URL
    }
  }

  // No Origin or Referer header - could be same-origin without headers
  // or a non-browser client. Allow if no Origin header is present
  // (non-browser clients) but reject cross-origin browser requests.
  const host = request.headers.get("host");
  if (!origin && host) {
    // Same-origin request without Origin header (e.g., same-document navigation)
    return true;
  }

  return false;
}

/**
 * Generates a cryptographically signed CSRF token for a user.
 * Token format: base64url(userId.exp.signature)
 */
export function generateCsrfToken(userId: string): string {
  if (!CSRF_SECRET) {
    throw new Error("CSRF_SECRET is not configured.");
  }
  const timestamp = Date.now();
  const payload = `${userId}.${timestamp}`;
  const signature = createHmac("sha256", CSRF_SECRET).update(payload).digest("hex");
  const token = `${payload}.${signature}`;
  return Buffer.from(token).toString("base64url");
}

/**
 * Validates a CSRF token against the cookie value and signature.
 * Returns the userId if valid, null otherwise.
 */
export function validateCsrfToken(
  request: NextRequest,
  token: string | null
): string | null {
  if (!CSRF_SECRET || !token) return null;

  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8");
    const parts = decoded.split(".");
    if (parts.length !== 3) return null;

    const [userId, timestampStr, signature] = parts;
    const timestamp = parseInt(timestampStr, 10);

    // Token expires after 7 days
    if (isNaN(timestamp) || Date.now() - timestamp > 7 * 24 * 60 * 60 * 1000) {
      return null;
    }

    const payload = `${userId}.${timestampStr}`;
    const expectedSignature = createHmac("sha256", CSRF_SECRET).update(payload).digest("hex");

    if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature))) {
      return null;
    }

    // Verify token matches the cookie value (double-submit with signing)
    const cookieToken = request.cookies.get(CSRF_TOKEN_NAME)?.value;
    if (!cookieToken || cookieToken !== token) return null;

    return userId;
  } catch {
    return null;
  }
}

/**
 * Sets the CSRF token cookie on a response.
 */
export function setCsrfCookie(response: NextResponse, token: string): void {
  response.cookies.set(CSRF_TOKEN_NAME, token, CSRF_COOKIE_OPTIONS);
}

/**
 * Clears the CSRF token cookie.
 */
export function clearCsrfCookie(response: NextResponse): void {
  response.cookies.set(CSRF_TOKEN_NAME, "", { ...CSRF_COOKIE_OPTIONS, maxAge: 0 });
}

/**
 * Middleware wrapper for API routes that require CSRF protection.
 * Validates Origin/Referer and optionally CSRF token.
 *
 * @param handler - The API route handler
 * @param options - { requireToken: boolean } - if true, requires valid CSRF token
 */
export function withCsrf(
  handler: (request: NextRequest) => Promise<NextResponse>,
  options: { requireToken?: boolean } = {}
) {
  return async (request: NextRequest): Promise<NextResponse> => {
    // Only apply CSRF checks to state-changing methods
    const method = request.method;
    const isStateChanging = ["POST", "PUT", "PATCH", "DELETE"].includes(method);

    if (isStateChanging) {
      // Validate Origin/Referer
      if (!validateOrigin(request)) {
        return NextResponse.json(
          { ok: false, message: "Untrusted origin." },
          { status: 403 }
        );
      }

      // Validate CSRF token if required
      if (options.requireToken) {
        const token = request.headers.get(CSRF_HEADER_NAME);
        const userId = validateCsrfToken(request, token);
        if (!userId) {
          return NextResponse.json(
            { ok: false, message: "Invalid or missing CSRF token." },
            { status: 403 }
          );
        }
      }
    }

    return handler(request);
  };
}

export { CSRF_HEADER_NAME, CSRF_TOKEN_NAME };
