"use server";

import { revalidatePath } from "next/cache";

import { requireRole } from "@/lib/api-auth";
import { startStage, completeStage } from "@/lib/services/job-orders";

export async function startStageAction(jobOrderId: string, stageTemplateId: string) {
  const user = await requireRole("ADMIN", "PRODUCTION");
  await startStage(jobOrderId, stageTemplateId, user.id);
  revalidatePath("/production/queue");
  revalidatePath(`/production/job-orders/${jobOrderId}`);
}

export async function completeStageAction(jobOrderId: string, stageTemplateId: string) {
  const user = await requireRole("ADMIN", "PRODUCTION");
  await completeStage(jobOrderId, stageTemplateId, user.id);
  revalidatePath("/production/queue");
  revalidatePath(`/production/job-orders/${jobOrderId}`);
}
