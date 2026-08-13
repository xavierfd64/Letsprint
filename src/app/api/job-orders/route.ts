import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireRole, handleApiError } from "@/lib/api-auth";
import { createJobOrder } from "@/lib/services/job-orders";

export async function GET(req: NextRequest) {
  try {
    const user = await requireRole("ADMIN", "STAFF", "PRODUCTION", "CUSTOMER");
    const orderId = req.nextUrl.searchParams.get("orderId") ?? undefined;

    const where =
      user.role === "CUSTOMER"
        ? { order: { customer: { userId: user.id } }, ...(orderId ? { orderId } : {}) }
        : orderId
          ? { orderId }
          : undefined;

    const jobOrders = await prisma.jobOrder.findMany({
      where,
      include: {
        workflowTemplate: true,
        stageProgresses: { include: { stageTemplate: true }, orderBy: { stageTemplate: { sequenceOrder: "asc" } } },
        order: user.role === "PRODUCTION" ? false : { include: { customer: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(jobOrders);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole("ADMIN", "STAFF");
    const body = await req.json();
    const jobOrder = await createJobOrder(body, user.id);
    return NextResponse.json(jobOrder, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
