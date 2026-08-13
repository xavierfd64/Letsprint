import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requireRole, handleApiError } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";

const updateUserSchema = z.object({
  name: z.string().min(1).optional(),
  role: z.enum(["ADMIN", "STAFF", "PRODUCTION", "CUSTOMER"]).optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const admin = await requireRole("ADMIN");
    const { id } = await params;
    const data = updateUserSchema.parse(await req.json());
    const before = await prisma.user.findUnique({ where: { id } });
    const user = await prisma.user.update({
      where: { id },
      data,
      select: { id: true, name: true, email: true, role: true, createdAt: true },
    });
    await writeAuditLog({
      userId: admin.id,
      action: "USER_UPDATED",
      entityType: "User",
      entityId: id,
      before: before ? { name: before.name, role: before.role } : undefined,
      after: user,
    });
    return NextResponse.json(user);
  } catch (error) {
    return handleApiError(error);
  }
}
