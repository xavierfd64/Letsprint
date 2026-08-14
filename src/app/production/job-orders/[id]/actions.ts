"use server";

import { revalidatePath } from "next/cache";

import { requireRole } from "@/lib/api-auth";
import { startStage, completeStage } from "@/lib/services/job-orders";
import { recordQc } from "@/lib/services/qc";
import { completeRework } from "@/lib/services/rework";

export async function startStageAction(jobOrderId: string, stageTemplateId: string) {
  const user = await requireRole("ADMIN", "PRODUCTION");
  await startStage(jobOrderId, stageTemplateId, user.id);
  revalidatePath(`/production/job-orders/${jobOrderId}`);
  revalidatePath("/production/queue");
}

export async function completeStageAction(jobOrderId: string, stageTemplateId: string) {
  const user = await requireRole("ADMIN", "PRODUCTION");
  await completeStage(jobOrderId, stageTemplateId, user.id);
  revalidatePath(`/production/job-orders/${jobOrderId}`);
  revalidatePath("/production/queue");
}

export async function recordQcAction(jobOrderId: string, formData: FormData) {
  const user = await requireRole("ADMIN", "PRODUCTION");
  const result = formData.get("result") as "PASS" | "FAIL";
  await recordQc(
    {
      jobOrderId,
      stageProgressId: String(formData.get("stageProgressId") ?? ""),
      result,
      quantityChecked: String(formData.get("quantityChecked") ?? "0"),
      quantityFailed: String(formData.get("quantityFailed") ?? "0"),
      defectDescription: String(formData.get("defectDescription") ?? "") || undefined,
    },
    user.id
  );
  revalidatePath(`/production/job-orders/${jobOrderId}`);
  revalidatePath("/production/queue");
}

export async function completeReworkAction(jobOrderId: string, reworkRecordId: string) {
  const user = await requireRole("ADMIN", "PRODUCTION");
  await completeRework(reworkRecordId, user.id);
  revalidatePath(`/production/job-orders/${jobOrderId}`);
  revalidatePath("/production/queue");
}
