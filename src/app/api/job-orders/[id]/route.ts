import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { ApiError, requireRole, handleApiError } from "@/lib/api-auth";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("ADMIN", "STAFF", "PRODUCTION", "CUSTOMER");
    const { id } = await params;
    const jobOrder = await prisma.jobOrder.findUnique({
      where: { id },
      include: {
        workflowTemplate: true,
        stageProgresses: {
          include: { stageTemplate: true, assignedUser: true },
          orderBy: { stageTemplate: { sequenceOrder: "asc" } },
        },
        qcRecords: true,
        reworkRecords: true,
        fulfillments: true,
        files: true,
        order: { include: { customer: true } },
      },
    });
    if (!jobOrder) throw new ApiError(404, "Job order not found");
    if (user.role === "CUSTOMER" && jobOrder.order.customer.userId !== user.id) {
      throw new ApiError(403, "Forbidden");
    }

    if (user.role === "PRODUCTION") {
      // Production must never see pricing/payment/customer contact info.
      const { order: _order, ...safeJobOrder } = jobOrder;
      void _order;
      return NextResponse.json(safeJobOrder);
    }

    return NextResponse.json(jobOrder);
  } catch (error) {
    return handleApiError(error);
  }
}
