import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/api-auth";
import { refreshOrderPaymentGate } from "@/lib/services/orders";

export const recordPaymentSchema = z.object({
  orderId: z.string().min(1),
  amount: z.coerce.number().positive(),
  type: z.enum(["PARTIAL", "FULL", "TERMS_INVOICE"]),
  method: z.string().min(1),
  proofFileUrl: z.string().optional(),
});

export type RecordPaymentInput = z.input<typeof recordPaymentSchema>;

export async function recordPayment(input: RecordPaymentInput, actorId: string) {
  const data = recordPaymentSchema.parse(input);
  const order = await prisma.order.findUnique({ where: { id: data.orderId } });
  if (!order) throw new ApiError(404, "Order not found");

  const payment = await prisma.payment.create({
    data: {
      orderId: data.orderId,
      amount: data.amount,
      type: data.type,
      method: data.method,
      proofFileUrl: data.proofFileUrl,
      recordedById: actorId,
      status: "PENDING_VERIFICATION",
    },
  });

  await writeAuditLog({
    userId: actorId,
    action: "PAYMENT_RECORDED",
    entityType: "Payment",
    entityId: payment.id,
    after: payment,
  });

  return payment;
}

export async function verifyPayment(paymentId: string, approve: boolean, actorId: string) {
  const payment = await prisma.payment.findUnique({ where: { id: paymentId } });
  if (!payment) throw new ApiError(404, "Payment not found");
  if (payment.status !== "PENDING_VERIFICATION") {
    throw new ApiError(400, `Payment already ${payment.status}`);
  }

  const updated = await prisma.payment.update({
    where: { id: paymentId },
    data: {
      status: approve ? "VERIFIED" : "REJECTED",
      verifiedAt: approve ? new Date() : null,
    },
  });

  await writeAuditLog({
    userId: actorId,
    action: approve ? "PAYMENT_VERIFIED" : "PAYMENT_REJECTED",
    entityType: "Payment",
    entityId: paymentId,
    before: { status: payment.status },
    after: { status: updated.status },
  });

  if (approve) {
    await refreshOrderPaymentGate(payment.orderId, actorId);
  }

  return updated;
}
