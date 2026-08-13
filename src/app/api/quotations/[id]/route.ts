import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { ApiError, requireRole, handleApiError } from "@/lib/api-auth";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("ADMIN", "STAFF", "CUSTOMER");
    const { id } = await params;
    const quotation = await prisma.quotation.findUnique({
      where: { id },
      include: { customer: true, items: true },
    });
    if (!quotation) throw new ApiError(404, "Quotation not found");
    if (user.role === "CUSTOMER" && quotation.customer.userId !== user.id) {
      throw new ApiError(403, "Forbidden");
    }
    return NextResponse.json(quotation);
  } catch (error) {
    return handleApiError(error);
  }
}
