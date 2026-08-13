import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requireRole, handleApiError } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";

export async function GET() {
  try {
    await requireRole("ADMIN", "STAFF", "PRODUCTION");
    const templates = await prisma.productionWorkflowTemplate.findMany({
      include: { stages: { orderBy: { sequenceOrder: "asc" } } },
      orderBy: { name: "asc" },
    });
    return NextResponse.json(templates);
  } catch (error) {
    return handleApiError(error);
  }
}

const createTemplateSchema = z.object({
  name: z.string().min(1),
  stages: z
    .array(z.object({ name: z.string().min(1), requiresQC: z.boolean().default(false) }))
    .min(1),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole("ADMIN");
    const data = createTemplateSchema.parse(await req.json());
    const template = await prisma.productionWorkflowTemplate.create({
      data: {
        name: data.name,
        stages: {
          create: data.stages.map((stage, index) => ({
            name: stage.name,
            sequenceOrder: index + 1,
            requiresQC: stage.requiresQC,
          })),
        },
      },
      include: { stages: true },
    });
    await writeAuditLog({
      userId: user.id,
      action: "WORKFLOW_TEMPLATE_CREATED",
      entityType: "ProductionWorkflowTemplate",
      entityId: template.id,
      after: template,
    });
    return NextResponse.json(template, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
