import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/api-auth";
import { finishStageAndAdvance } from "@/lib/services/job-orders";

export const recordQcSchema = z.object({
  jobOrderId: z.string().min(1),
  stageProgressId: z.string().min(1),
  result: z.enum(["PASS", "FAIL"]),
  quantityChecked: z.coerce.number().int().positive(),
  quantityFailed: z.coerce.number().int().nonnegative().default(0),
  defectDescription: z.string().optional(),
  reworkAssignedStageId: z.string().optional(),
});

export type RecordQcInput = z.input<typeof recordQcSchema>;

/** Rule 4: QC FAIL auto-creates a ReworkRecord and moves the Job Order to REWORK. */
export async function recordQc(input: RecordQcInput, actorId: string) {
  const data = recordQcSchema.parse(input);

  const stageProgress = await prisma.jobOrderStageProgress.findUnique({
    where: { id: data.stageProgressId },
    include: {
      stageTemplate: true,
      jobOrder: {
        include: {
          stageProgresses: { include: { stageTemplate: true } },
        },
      },
    },
  });
  if (!stageProgress) throw new ApiError(404, "Stage progress not found");
  if (stageProgress.jobOrderId !== data.jobOrderId) throw new ApiError(400, "Stage does not belong to this job order");
  if (stageProgress.status !== "IN_PROGRESS") {
    throw new ApiError(400, "QC can only be recorded while the stage is in progress");
  }

  const qcRecord = await prisma.qCRecord.create({
    data: {
      jobOrderId: data.jobOrderId,
      stageProgressId: data.stageProgressId,
      result: data.result,
      quantityChecked: data.quantityChecked,
      quantityFailed: data.result === "FAIL" ? data.quantityFailed : 0,
      defectDescription: data.defectDescription,
      inspectedById: actorId,
    },
  });

  await writeAuditLog({
    userId: actorId,
    action: "QC_RECORDED",
    entityType: "QCRecord",
    entityId: qcRecord.id,
    after: qcRecord,
  });

  if (data.result === "PASS") {
    await finishStageAndAdvance(stageProgress.jobOrder.stageProgresses, stageProgress.id, actorId);
    return { qcRecord, reworkRecord: null };
  }

  const assignedStageId = data.reworkAssignedStageId ?? stageProgress.stageTemplateId;
  const reworkRecord = await prisma.reworkRecord.create({
    data: {
      jobOrderId: data.jobOrderId,
      qcRecordId: qcRecord.id,
      description: data.defectDescription ?? "QC failed — rework required",
      assignedStageId,
      assignedStageProgressId: stageProgress.id,
      status: "PENDING",
    },
  });

  await prisma.jobOrder.update({ where: { id: data.jobOrderId }, data: { status: "REWORK" } });

  await writeAuditLog({
    userId: actorId,
    action: "REWORK_CREATED",
    entityType: "ReworkRecord",
    entityId: reworkRecord.id,
    after: reworkRecord,
  });

  return { qcRecord, reworkRecord };
}
