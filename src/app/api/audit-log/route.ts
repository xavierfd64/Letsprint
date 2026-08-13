import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireRole, handleApiError } from "@/lib/api-auth";

export async function GET(req: NextRequest) {
  try {
    await requireRole("ADMIN");
    const q = req.nextUrl.searchParams.get("q") ?? undefined;
    const entityType = req.nextUrl.searchParams.get("entityType") ?? undefined;

    const logs = await prisma.auditLog.findMany({
      where: {
        ...(entityType ? { entityType } : {}),
        ...(q
          ? {
              OR: [
                { action: { contains: q, mode: "insensitive" } },
                { entityId: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: { user: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    return NextResponse.json(logs);
  } catch (error) {
    return handleApiError(error);
  }
}
