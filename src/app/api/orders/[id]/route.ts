import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { ApiError, requireRole, handleApiError } from "@/lib/api-auth";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("ADMIN", "STAFF", "CUSTOMER");
    const { id } = await params;
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        customer: true,
        quotation: { include: { items: true } },
        jobOrders: { include: { stageProgresses: { include: { stageTemplate: true } } } },
        payments: true,
        paymentExceptions: true,
      },
    });
    if (!order) throw new ApiError(404, "Order not found");
    if (user.role === "CUSTOMER" && order.customer.userId !== user.id) {
      throw new ApiError(403, "Forbidden");
    }
    return NextResponse.json(order);
  } catch (error) {
    return handleApiError(error);
  }
}
