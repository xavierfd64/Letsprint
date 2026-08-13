import { z } from "zod";
import type { Role } from "@prisma/client";

import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/api-auth";

export const quotationItemSchema = z.object({
  productType: z.string().min(1),
  description: z.string().min(1),
  quantity: z.coerce.number().int().positive(),
  unitPrice: z.coerce.number().nonnegative(),
});

export const createQuotationSchema = z.object({
  customerId: z.string().min(1),
  items: z.array(quotationItemSchema).min(1),
});

export type CreateQuotationInput = z.input<typeof createQuotationSchema>;

async function nextQuotationNo() {
  const count = await prisma.quotation.count();
  return `QTN-${String(count + 1).padStart(4, "0")}`;
}

export async function createQuotation(input: CreateQuotationInput, actorId: string) {
  const data = createQuotationSchema.parse(input);
  const items = data.items.map((item) => ({
    ...item,
    subtotal: item.quantity * item.unitPrice,
  }));
  const totalAmount = items.reduce((sum, item) => sum + item.subtotal, 0);
  const quotationNo = await nextQuotationNo();

  const quotation = await prisma.quotation.create({
    data: {
      quotationNo,
      customerId: data.customerId,
      status: "SENT",
      totalAmount,
      createdById: actorId,
      items: { create: items },
    },
    include: { items: true },
  });

  await writeAuditLog({
    userId: actorId,
    action: "QUOTATION_CREATED",
    entityType: "Quotation",
    entityId: quotation.id,
    after: quotation,
  });

  return quotation;
}

export async function approveQuotation(quotationId: string, actorId: string, actorRole: Role) {
  const quotation = await prisma.quotation.findUnique({
    where: { id: quotationId },
    include: { customer: true },
  });
  if (!quotation) throw new ApiError(404, "Quotation not found");
  if (actorRole === "CUSTOMER" && quotation.customer.userId !== actorId) {
    throw new ApiError(403, "Forbidden");
  }
  if (quotation.status !== "SENT") {
    throw new ApiError(400, `Cannot approve a quotation in status ${quotation.status}`);
  }

  const updated = await prisma.quotation.update({
    where: { id: quotationId },
    data: { status: "APPROVED", approvedAt: new Date() },
  });

  await writeAuditLog({
    userId: actorId,
    action: "QUOTATION_APPROVED",
    entityType: "Quotation",
    entityId: quotationId,
    before: { status: quotation.status },
    after: { status: updated.status },
  });

  return updated;
}

export async function rejectQuotation(quotationId: string, actorId: string, actorRole: Role) {
  const quotation = await prisma.quotation.findUnique({
    where: { id: quotationId },
    include: { customer: true },
  });
  if (!quotation) throw new ApiError(404, "Quotation not found");
  if (actorRole === "CUSTOMER" && quotation.customer.userId !== actorId) {
    throw new ApiError(403, "Forbidden");
  }
  if (quotation.status !== "SENT") {
    throw new ApiError(400, `Cannot reject a quotation in status ${quotation.status}`);
  }

  const updated = await prisma.quotation.update({
    where: { id: quotationId },
    data: { status: "REJECTED", rejectedAt: new Date() },
  });

  await writeAuditLog({
    userId: actorId,
    action: "QUOTATION_REJECTED",
    entityType: "Quotation",
    entityId: quotationId,
    before: { status: quotation.status },
    after: { status: updated.status },
  });

  return updated;
}

async function nextOrderNo() {
  const count = await prisma.order.count();
  return `ORD-${String(count + 1).padStart(4, "0")}`;
}

export async function convertQuotationToOrder(quotationId: string, actorId: string) {
  const quotation = await prisma.quotation.findUnique({ where: { id: quotationId } });
  if (!quotation) throw new ApiError(404, "Quotation not found");
  if (quotation.status !== "APPROVED") {
    throw new ApiError(400, "Quotation must be approved by the customer before it can become an order");
  }

  const existingOrder = await prisma.order.findFirst({ where: { quotationId } });
  if (existingOrder) throw new ApiError(400, "This quotation already has an order");

  const orderNo = await nextOrderNo();
  const order = await prisma.order.create({
    data: {
      orderNo,
      customerId: quotation.customerId,
      quotationId: quotation.id,
      status: "PENDING_APPROVAL",
    },
  });

  await writeAuditLog({
    userId: actorId,
    action: "ORDER_CREATED_FROM_QUOTATION",
    entityType: "Order",
    entityId: order.id,
    after: order,
  });

  return order;
}
