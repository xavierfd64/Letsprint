"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";

export async function createWorkflowTemplateAction(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const name = String(formData.get("name") ?? "");
  const stageNames = String(formData.get("stages") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const qcStage = String(formData.get("qcStage") ?? "");
  if (!name || stageNames.length === 0) return;

  const template = await prisma.productionWorkflowTemplate.create({
    data: {
      name,
      stages: {
        create: stageNames.map((stageName, index) => ({
          name: stageName,
          sequenceOrder: index + 1,
          requiresQC: stageName.toLowerCase() === qcStage.toLowerCase(),
        })),
      },
    },
    include: { stages: true },
  });

  await writeAuditLog({
    userId: admin.id,
    action: "WORKFLOW_TEMPLATE_CREATED",
    entityType: "ProductionWorkflowTemplate",
    entityId: template.id,
    after: template,
  });

  revalidatePath("/admin/workflow-templates");
}
