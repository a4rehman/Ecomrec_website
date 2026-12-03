import { NextRequest, NextResponse } from "next/server";
import { sendSupportEmail } from "@/lib/email/mailer";
import { ContactNotificationData } from "@/types/email";
import { validateOrigin } from "@/lib/csrf";
import { checkRateLimit } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  if (!validateOrigin(request)) {
    return NextResponse.json({ ok: false, message: "Untrusted origin." }, { status: 403 });
  }

  // Rate limit: 5 requests per minute per IP for contact form
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0] || "local";
  const rateLimit = checkRateLimit(`contact:${ip}`, 5, 60 * 1000);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { ok: false, message: `Too many contact requests. Try again in ${rateLimit.retryAfterSeconds} seconds.` },
      { status: 429 }
    );
  }

  try {
    const data: ContactNotificationData = await request.json();
    const result = await sendSupportEmail({
      name: data.name,
      email: data.email,
      phone: data.phone,
      message: data.message,
      dateTime: data.dateTime || new Date().toLocaleString("en-PK", { timeZone: "Asia/Karachi" }),
    });
    return NextResponse.json(result, { status: result.ok ? 200 : 200 });
  } catch (error) {
    console.error("Contact notification API error:", error);
    return NextResponse.json({ ok: false, message: "Failed to send contact message." }, { status: 200 });
  }
}
