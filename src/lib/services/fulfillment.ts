import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/api-auth";

export const createFulfillmentSchema = z.object({
  jobOrderId: z.string().min(1),
  method: z.enum(["PICKUP", "DELIVERY", "INSTALLATION"]),
  trackingNumber: z.string().optional(),
  scheduledAt: z.string().optional(),
});

export type CreateFulfillmentInput = z.input<typeof createFulfillmentSchema>;

export async function createFulfillment(input: CreateFulfillmentInput, actorId: string) {
  const data = createFulfillmentSchema.parse(input);
  const jobOrder = await prisma.jobOrder.findUnique({ where: { id: data.jobOrderId } });
  if (!jobOrder) throw new ApiError(404, "Job order not found");

  const fulfillment = await prisma.fulfillment.create({
    data: {
      jobOrderId: data.jobOrderId,
      method: data.method,
      trackingNumber: data.trackingNumber,
      scheduledAt: data.scheduledAt ? new Date(data.scheduledAt) : null,
      status: "SCHEDULED",
    },
  });

  await writeAuditLog({
    userId: actorId,
    action: "FULFILLMENT_CREATED",
    entityType: "Fulfillment",
    entityId: fulfillment.id,
    after: fulfillment,
  });

  return fulfillment;
}

const FULFILLMENT_STATUSES = ["PENDING", "SCHEDULED", "IN_TRANSIT", "DELIVERED", "INSTALLED", "COMPLETED"] as const;

export async function updateFulfillmentStatus(
  fulfillmentId: string,
  status: (typeof FULFILLMENT_STATUSES)[number],
  actorId: string
) {
  const fulfillment = await prisma.fulfillment.findUnique({ where: { id: fulfillmentId } });
  if (!fulfillment) throw new ApiError(404, "Fulfillment not found");

  const updated = await prisma.fulfillment.update({
    where: { id: fulfillmentId },
    data: { status, completedAt: status === "COMPLETED" ? new Date() : fulfillment.completedAt },
  });

  await writeAuditLog({
    userId: actorId,
    action: "FULFILLMENT_STATUS_UPDATED",
    entityType: "Fulfillment",
    entityId: fulfillmentId,
    before: { status: fulfillment.status },
    after: { status: updated.status },
  });

  if (status === "COMPLETED") {
    await maybeCompleteJobOrder(fulfillment.jobOrderId, actorId);
  }

  return updated;
}

async function isOrderFullyPaidOrExempt(orderId: string): Promise<boolean> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { payments: true, paymentExceptions: true, quotation: true },
  });
  if (!order) return false;
  if (order.paymentExceptions.length > 0) return true;

  const verifiedTotal = order.payments
    .filter((p) => p.status === "VERIFIED")
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const totalDue = order.quotation ? Number(order.quotation.totalAmount) : 0;
  return totalDue > 0 && verifiedTotal >= totalDue;
}

/** Rule 2: JO cannot be released without full payment or an authorized exception. */
export async function releaseJobOrder(jobOrderId: string, actorId: string) {
  const jobOrder = await prisma.jobOrder.findUnique({ where: { id: jobOrderId } });
  if (!jobOrder) throw new ApiError(404, "Job order not found");
  if (jobOrder.status !== "READY" && jobOrder.status !== "ON_HOLD") {
    throw new ApiError(400, "Job order must be READY (all production stages complete) before release");
  }

  const fullyPaid = await isOrderFullyPaidOrExempt(jobOrder.orderId);
  if (!fullyPaid) {
    await prisma.jobOrder.update({ where: { id: jobOrderId }, data: { status: "ON_HOLD" } });
    await writeAuditLog({
      userId: actorId,
      action: "RELEASE_BLOCKED_PAYMENT_INCOMPLETE",
      entityType: "JobOrder",
      entityId: jobOrderId,
      after: { status: "ON_HOLD" },
    });
    throw new ApiError(
      403,
      "Job order cannot be released: full payment is not yet verified and no payment exception is on file."
    );
  }

  const updated = await prisma.jobOrder.update({
    where: { id: jobOrderId },
    data: { status: "RELEASED", releasedAt: new Date() },
  });

  await writeAuditLog({
    userId: actorId,
    action: "JOB_ORDER_RELEASED",
    entityType: "JobOrder",
    entityId: jobOrderId,
    before: { status: jobOrder.status },
    after: { status: updated.status },
  });

  return updated;
}

async function maybeCompleteJobOrder(jobOrderId: string, actorId: string) {
  const jobOrder = await prisma.jobOrder.findUnique({ where: { id: jobOrderId } });
  if (!jobOrder || jobOrder.status !== "RELEASED") return;

  await prisma.jobOrder.update({ where: { id: jobOrderId }, data: { status: "COMPLETED", completedAt: new Date() } });
  await writeAuditLog({
    userId: actorId,
    action: "JOB_ORDER_COMPLETED",
    entityType: "JobOrder",
    entityId: jobOrderId,
    before: { status: jobOrder.status },
    after: { status: "COMPLETED" },
  });

  const order = await prisma.order.findUnique({
    where: { id: jobOrder.orderId },
    include: { jobOrders: true },
  });
  if (order && order.jobOrders.every((jo) => jo.id === jobOrderId || jo.status === "COMPLETED")) {
    await prisma.order.update({ where: { id: order.id }, data: { status: "COMPLETED", completedAt: new Date() } });
    await writeAuditLog({
      userId: actorId,
      action: "ORDER_COMPLETED",
      entityType: "Order",
      entityId: order.id,
      after: { status: "COMPLETED" },
    });
  }
}
