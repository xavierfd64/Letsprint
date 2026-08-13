import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";
import { ApiError } from "@/lib/api-auth";

/**
 * Rework completion routes back to QC, not straight to the next stage (rule 4):
 * the QC stage's progress goes back to IN_PROGRESS so a fresh QCRecord can be
 * submitted against it.
 */
export async function completeRework(reworkRecordId: string, actorId: string) {
  const rework = await prisma.reworkRecord.findUnique({
    where: { id: reworkRecordId },
    include: { qcRecord: { include: { stageProgress: true } } },
  });
  if (!rework) throw new ApiError(404, "Rework record not found");
  if (rework.status === "COMPLETED") throw new ApiError(400, "Rework already completed");

  const updated = await prisma.reworkRecord.update({
    where: { id: reworkRecordId },
    data: { status: "COMPLETED", completedAt: new Date() },
  });

  const qcStageProgress = rework.qcRecord.stageProgress;
  await prisma.jobOrderStageProgress.update({
    where: { id: qcStageProgress.id },
    data: { status: "IN_PROGRESS", startedAt: new Date() },
  });
  await prisma.jobOrder.update({ where: { id: rework.jobOrderId }, data: { status: "QC" } });

  await writeAuditLog({
    userId: actorId,
    action: "REWORK_COMPLETED",
    entityType: "ReworkRecord",
    entityId: reworkRecordId,
    before: { status: rework.status },
    after: { status: updated.status },
  });

  return updated;
}
