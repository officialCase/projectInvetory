import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

/** GET /api/health - Safe diagnostics (no secrets). */
export async function GET() {
  const hasDbUrl = !!process.env.DATABASE_URL;
  let dbOk = false;
  let dbError = "";

  if (hasDbUrl) {
    try {
      await prisma.order.findFirst({ select: { id: true } });
      dbOk = true;
    } catch (e) {
      dbError = e instanceof Error ? e.message : String(e);
    }
  }

  return NextResponse.json({
    env: { hasDatabaseUrl: hasDbUrl },
    database: dbOk ? "ok" : dbError || (hasDbUrl ? "unknown" : "DATABASE_URL missing"),
  });
}
