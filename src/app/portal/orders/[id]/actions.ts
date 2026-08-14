"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { ApiError, requireRole } from "@/lib/api-auth";
import { getStorageDriver } from "@/lib/storage";
import { writeAuditLog } from "@/lib/audit";

export async function uploadPaymentProofAction(orderId: string, formData: FormData) {
  const user = await requireRole("CUSTOMER");
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { customer: true } });
  if (!order || order.customer.userId !== user.id) throw new ApiError(403, "Forbidden");

  const amount = Number(formData.get("amount") ?? 0);
  const type = formData.get("type") as "PARTIAL" | "FULL" | "TERMS_INVOICE";
  const file = formData.get("proof") as File | null;
  if (!file || amount <= 0) return;

  const saved = await getStorageDriver().save(file);
  const payment = await prisma.payment.create({
    data: {
      orderId,
      amount,
      type,
      method: "Customer upload",
      proofFileUrl: saved.url,
      recordedById: user.id,
      status: "PENDING_VERIFICATION",
    },
  });

  await writeAuditLog({
    userId: user.id,
    action: "PAYMENT_PROOF_UPLOADED",
    entityType: "Payment",
    entityId: payment.id,
    after: payment,
  });

  revalidatePath(`/portal/orders/${orderId}`);
}

export async function approveDesignAction(orderId: string, fileAssetId: string) {
  const user = await requireRole("CUSTOMER");
  const file = await prisma.fileAsset.findUnique({
    where: { id: fileAssetId },
    include: { jobOrder: { include: { order: { include: { customer: true } } } } },
  });
  if (!file?.jobOrder || file.jobOrder.order.customer.userId !== user.id) throw new ApiError(403, "Forbidden");

  const updated = await prisma.fileAsset.update({
    where: { id: fileAssetId },
    data: { type: "APPROVED_DESIGN" },
  });

  await writeAuditLog({
    userId: user.id,
    action: "DESIGN_APPROVED",
    entityType: "FileAsset",
    entityId: fileAssetId,
    after: updated,
  });

  revalidatePath(`/portal/orders/${orderId}`);
}
