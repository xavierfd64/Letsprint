import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/api-auth";
import { canOrderStartProduction } from "@/lib/services/orders";

export const createJobOrderSchema = z.object({
  orderId: z.string().min(1),
  productType: z.string().min(1),
  description: z.string().min(1),
  quantity: z.coerce.number().int().positive(),
  workflowTemplateId: z.string().min(1),
  deadline: z.string().optional(),
});

export type CreateJobOrderInput = z.input<typeof createJobOrderSchema>;

async function nextJobOrderNo() {
  const count = await prisma.jobOrder.count();
  return `JO-${String(count + 1).padStart(4, "0")}`;
}

export async function createJobOrder(input: CreateJobOrderInput, actorId: string) {
  const data = createJobOrderSchema.parse(input);

  const order = await prisma.order.findUnique({ where: { id: data.orderId } });
  if (!order) throw new ApiError(404, "Order not found");

  const stages = await prisma.productionStageTemplate.findMany({
    where: { workflowTemplateId: data.workflowTemplateId },
    orderBy: { sequenceOrder: "asc" },
  });
  if (stages.length === 0) throw new ApiError(400, "Workflow template has no stages");

  const jobOrderNo = await nextJobOrderNo();

  const jobOrder = await prisma.jobOrder.create({
    data: {
      jobOrderNo,
      orderId: data.orderId,
      productType: data.productType,
      description: data.description,
      quantity: data.quantity,
      workflowTemplateId: data.workflowTemplateId,
      currentStageId: stages[0].id,
      deadline: data.deadline ? new Date(data.deadline) : null,
      stageProgresses: {
        create: stages.map((stage, index) => ({
          stageTemplateId: stage.id,
          status: index === 0 ? "READY" : "LOCKED",
        })),
      },
    },
    include: { stageProgresses: true },
  });

  await writeAuditLog({
    userId: actorId,
    action: "JOB_ORDER_CREATED",
    entityType: "JobOrder",
    entityId: jobOrder.id,
    after: jobOrder,
  });

  return jobOrder;
}

function jobOrderStatusForStage(stageName: string): "IN_DESIGN" | "QC" | "IN_PRODUCTION" {
  if (stageName.toLowerCase() === "design") return "IN_DESIGN";
  if (stageName.toLowerCase() === "qc") return "QC";
  return "IN_PRODUCTION";
}

/** Rule 3 (sequential stages) + rule 1 (payment gate before production start). */
export async function startStage(jobOrderId: string, stageTemplateId: string, actorId: string) {
  const jobOrder = await prisma.jobOrder.findUnique({
    where: { id: jobOrderId },
    include: { stageProgresses: { include: { stageTemplate: true } } },
  });
  if (!jobOrder) throw new ApiError(404, "Job order not found");

  const progress = jobOrder.stageProgresses.find((p) => p.stageTemplateId === stageTemplateId);
  if (!progress) throw new ApiError(404, "Stage not found on this job order");
  if (progress.status !== "READY") {
    throw new ApiError(400, `Stage is ${progress.status}, not READY. Complete the prior stage first.`);
  }

  const isFirstStageOfJobOrder = jobOrder.status === "PENDING";
  if (isFirstStageOfJobOrder) {
    const canStart = await canOrderStartProduction(jobOrder.orderId);
    if (!canStart) {
      throw new ApiError(
        403,
        "Order cannot start production until payment is verified or a payment exception is granted."
      );
    }
  }

  const updated = await prisma.jobOrderStageProgress.update({
    where: { id: progress.id },
    data: { status: "IN_PROGRESS", startedAt: new Date(), assignedUserId: actorId },
  });

  await prisma.jobOrder.update({
    where: { id: jobOrderId },
    data: {
      currentStageId: stageTemplateId,
      status: jobOrderStatusForStage(progress.stageTemplate.name),
    },
  });

  await writeAuditLog({
    userId: actorId,
    action: "STAGE_STARTED",
    entityType: "JobOrderStageProgress",
    entityId: progress.id,
    before: { status: progress.status },
    after: { status: updated.status },
  });

  return updated;
}

/**
 * Completes a stage that does NOT require QC and unlocks the next one.
 * QC-requiring stages are completed via `recordQc` instead (rule 4).
 */
export async function completeStage(jobOrderId: string, stageTemplateId: string, actorId: string, notes?: string) {
  const jobOrder = await prisma.jobOrder.findUnique({
    where: { id: jobOrderId },
    include: {
      stageProgresses: { include: { stageTemplate: true }, orderBy: { stageTemplate: { sequenceOrder: "asc" } } },
    },
  });
  if (!jobOrder) throw new ApiError(404, "Job order not found");

  const progress = jobOrder.stageProgresses.find((p) => p.stageTemplateId === stageTemplateId);
  if (!progress) throw new ApiError(404, "Stage not found on this job order");
  if (progress.status !== "IN_PROGRESS") throw new ApiError(400, "Stage is not in progress");
  if (progress.stageTemplate.requiresQC) {
    throw new ApiError(400, "This stage requires a QC record to complete. Use the QC entry instead.");
  }

  return finishStageAndAdvance(jobOrder.stageProgresses, progress.id, actorId, notes);
}

interface StageProgressWithTemplate {
  id: string;
  status: string;
  stageTemplateId: string;
  stageTemplate: { sequenceOrder: number; name: string };
}

/** Shared advance-to-next-stage logic used by completeStage and QC PASS. */
export async function finishStageAndAdvance(
  stageProgresses: StageProgressWithTemplate[],
  progressId: string,
  actorId: string,
  notes?: string
) {
  const sorted = [...stageProgresses].sort((a, b) => a.stageTemplate.sequenceOrder - b.stageTemplate.sequenceOrder);
  const index = sorted.findIndex((p) => p.id === progressId);
  const current = sorted[index];

  const updated = await prisma.jobOrderStageProgress.update({
    where: { id: progressId },
    data: { status: "COMPLETED", completedAt: new Date(), notes: notes ?? undefined },
  });

  const jobOrderId = (await prisma.jobOrderStageProgress.findUniqueOrThrow({ where: { id: progressId } })).jobOrderId;
  const next = sorted[index + 1];

  if (next) {
    await prisma.jobOrderStageProgress.update({ where: { id: next.id }, data: { status: "READY" } });
    await prisma.jobOrder.update({
      where: { id: jobOrderId },
      data: { currentStageId: next.stageTemplateId, status: jobOrderStatusForStage(next.stageTemplate.name) },
    });
  } else {
    await prisma.jobOrder.update({
      where: { id: jobOrderId },
      data: { currentStageId: null, status: "READY" },
    });
  }

  await writeAuditLog({
    userId: actorId,
    action: "STAGE_COMPLETED",
    entityType: "JobOrderStageProgress",
    entityId: progressId,
    before: { status: current.status },
    after: { status: "COMPLETED" },
  });

  return updated;
}
