import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/api-auth";

/**
 * Business rule 1: an order's production gate opens once there is at least
 * one VERIFIED payment on the order, or an approved PaymentException exists.
 * Called after payment verification / exception creation to flip the order
 * from PENDING_APPROVAL to APPROVED (or back on rejection).
 */
export async function refreshOrderPaymentGate(orderId: string, actorId: string) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { payments: true, paymentExceptions: true },
  });
  if (!order) throw new ApiError(404, "Order not found");

  const hasVerifiedPayment = order.payments.some((p) => p.status === "VERIFIED");
  const hasException = order.paymentExceptions.length > 0;
  const gateOpen = hasVerifiedPayment || hasException;

  if (gateOpen && order.status === "PENDING_APPROVAL") {
    const updated = await prisma.order.update({
      where: { id: orderId },
      data: { status: "APPROVED", approvedAt: new Date() },
    });
    await writeAuditLog({
      userId: actorId,
      action: "ORDER_PAYMENT_GATE_OPENED",
      entityType: "Order",
      entityId: orderId,
      before: { status: order.status },
      after: { status: updated.status },
    });
    return updated;
  }

  return order;
}

/** True once the order is allowed to begin production (rule 1). */
export async function canOrderStartProduction(orderId: string): Promise<boolean> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { payments: true, paymentExceptions: true },
  });
  if (!order) return false;
  const hasVerifiedPayment = order.payments.some((p) => p.status === "VERIFIED");
  const hasException = order.paymentExceptions.length > 0;
  return order.status !== "PENDING_APPROVAL" && (hasVerifiedPayment || hasException);
}
