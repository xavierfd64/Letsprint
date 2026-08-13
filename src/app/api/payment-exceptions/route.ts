import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { requireRole, handleApiError } from "@/lib/api-auth";
import { createPaymentException } from "@/lib/services/payment-exceptions";

export async function GET(req: NextRequest) {
  try {
    await requireRole("ADMIN", "STAFF");
    const orderId = req.nextUrl.searchParams.get("orderId") ?? undefined;
    const exceptions = await prisma.paymentException.findMany({
      where: orderId ? { orderId } : undefined,
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(exceptions);
  } catch (error) {
    return handleApiError(error);
  }
}

/** Only admins may grant payment exceptions. */
export async function POST(req: NextRequest) {
  try {
    const user = await requireRole("ADMIN");
    const body = await req.json();
    const exception = await createPaymentException(body, user.id);
    return NextResponse.json(exception, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
