import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireRole, handleApiError } from "@/lib/api-auth";

export async function GET() {
  try {
    const user = await requireRole("ADMIN", "STAFF", "CUSTOMER");
    const orders = await prisma.order.findMany({
      where: user.role === "CUSTOMER" ? { customer: { userId: user.id } } : undefined,
      include: { customer: true, jobOrders: true, payments: true, paymentExceptions: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(orders);
  } catch (error) {
    return handleApiError(error);
  }
}
