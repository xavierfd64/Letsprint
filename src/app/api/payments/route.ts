import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { ApiError, requireRole, handleApiError } from "@/lib/api-auth";
import { recordPayment } from "@/lib/services/payments";
import { getStorageDriver } from "@/lib/storage";
import { writeAuditLog } from "@/lib/audit";

export async function GET(req: NextRequest) {
  try {
    const user = await requireRole("ADMIN", "STAFF", "CUSTOMER");
    const orderId = req.nextUrl.searchParams.get("orderId") ?? undefined;
    const payments = await prisma.payment.findMany({
      where: {
        ...(orderId ? { orderId } : {}),
        ...(user.role === "CUSTOMER" ? { order: { customer: { userId: user.id } } } : {}),
      },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(payments);
  } catch (error) {
    return handleApiError(error);
  }
}

/** Staff records a payment directly, or a customer uploads payment proof (multipart). */
export async function POST(req: NextRequest) {
  try {
    const user = await requireRole("ADMIN", "STAFF", "CUSTOMER");
    const contentType = req.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const orderId = String(form.get("orderId") ?? "");
      const amount = Number(form.get("amount") ?? 0);
      const type = String(form.get("type") ?? "PARTIAL") as "PARTIAL" | "FULL" | "TERMS_INVOICE";
      const method = String(form.get("method") ?? "Uploaded proof");
      const file = form.get("proof") as File | null;

      const order = await prisma.order.findUnique({ where: { id: orderId } });
      if (!order) throw new ApiError(404, "Order not found");
      if (user.role === "CUSTOMER") {
        const customer = await prisma.customer.findFirst({ where: { userId: user.id } });
        if (!customer || customer.id !== order.customerId) throw new ApiError(403, "Forbidden");
      }

      let proofFileUrl: string | undefined;
      if (file) {
        const saved = await getStorageDriver().save(file);
        proofFileUrl = saved.url;
      }

      const payment = await prisma.payment.create({
        data: { orderId, amount, type, method, proofFileUrl, recordedById: user.id, status: "PENDING_VERIFICATION" },
      });
      await writeAuditLog({
        userId: user.id,
        action: "PAYMENT_PROOF_UPLOADED",
        entityType: "Payment",
        entityId: payment.id,
        after: payment,
      });
      return NextResponse.json(payment, { status: 201 });
    }

    if (user.role === "CUSTOMER") throw new ApiError(403, "Forbidden");
    const body = await req.json();
    const payment = await recordPayment(body, user.id);
    return NextResponse.json(payment, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
