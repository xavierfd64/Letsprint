import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/api-auth";
import { refreshOrderPaymentGate } from "@/lib/services/orders";

export const createPaymentExceptionSchema = z.object({
  orderId: z.string().min(1),
  type: z.enum(["GOVERNMENT", "LARGE_ACCOUNT", "OTHER"]),
  notes: z.string().optional(),
});

export type CreatePaymentExceptionInput = z.input<typeof createPaymentExceptionSchema>;

/** Only admins may grant payment exceptions (bypasses the payment gate). */
export async function createPaymentException(input: CreatePaymentExceptionInput, actorId: string) {
  const data = createPaymentExceptionSchema.parse(input);
  const order = await prisma.order.findUnique({ where: { id: data.orderId } });
  if (!order) throw new ApiError(404, "Order not found");

  const exception = await prisma.paymentException.create({
    data: {
      orderId: data.orderId,
      type: data.type,
      notes: data.notes,
      approvedById: actorId,
    },
  });

  await writeAuditLog({
    userId: actorId,
    action: "PAYMENT_EXCEPTION_GRANTED",
    entityType: "PaymentException",
    entityId: exception.id,
    after: exception,
  });

  await refreshOrderPaymentGate(data.orderId, actorId);

  return exception;
}
