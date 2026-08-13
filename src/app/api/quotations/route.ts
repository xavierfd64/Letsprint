import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireRole, handleApiError } from "@/lib/api-auth";
import { createQuotation } from "@/lib/services/quotations";

export async function GET() {
  try {
    const user = await requireRole("ADMIN", "STAFF", "CUSTOMER");
    const quotations = await prisma.quotation.findMany({
      where: user.role === "CUSTOMER" ? { customer: { userId: user.id } } : undefined,
      include: { customer: true, items: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(quotations);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole("ADMIN", "STAFF");
    const body = await req.json();
    const quotation = await createQuotation(body, user.id);
    return NextResponse.json(quotation, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
