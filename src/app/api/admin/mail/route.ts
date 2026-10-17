import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { requireAdminSession } from "@/lib/admin-session";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    if (!requireAdminSession(request)) {
      return NextResponse.json(
        { ok: false, message: "Administrator authentication is required." },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const status = searchParams.get("status")?.trim() || "all";
    const type = searchParams.get("type")?.trim() || "all";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20", 10)));
    const skip = (page - 1) * limit;

    const where: any = {};

    if (status !== "all") {
      where.status = status;
    }

    if (type !== "all") {
      where.emailType = type;
    }

    if (search) {
      where.OR = [
        { orderId: { contains: search } },
        { recipient: { contains: search } },
        { customerName: { contains: search } },
        { subject: { contains: search } },
      ];
    }

    try {
      const [logs, totalCount, sentCount, failedCount] = await Promise.all([
        prisma.emailLog.findMany({
          where,
          orderBy: { createdAt: "desc" },
          skip,
          take: limit,
        }),
        prisma.emailLog.count({ where }),
        prisma.emailLog.count({ where: { status: "Sent" } }),
        prisma.emailLog.count({ where: { status: "Failed" } }),
      ]);

      const totalPages = Math.ceil(totalCount / limit) || 1;

      return NextResponse.json({
        ok: true,
        logs,
        totalCount,
        sentCount,
        failedCount,
        page,
        totalPages,
      });
    } catch (dbErr: any) {
      console.warn("[admin-mail] DB query failed or table not yet migrated:", dbErr?.message || dbErr);
      return NextResponse.json({
        ok: true,
        logs: [],
        totalCount: 0,
        sentCount: 0,
        failedCount: 0,
        page: 1,
        totalPages: 1,
      });
    }
  } catch (err: any) {
    console.error("[admin-mail] Error in GET /api/admin/mail:", err);
    return NextResponse.json(
      { ok: false, message: "Failed to retrieve email logs." },
      { status: 500 }
    );
  }
}
