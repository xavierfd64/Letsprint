import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireRole, handleApiError } from "@/lib/api-auth";
import { startStage, completeStage } from "@/lib/services/job-orders";

const bodySchema = z.object({
  stageTemplateId: z.string().min(1),
  action: z.enum(["START", "COMPLETE"]),
  notes: z.string().optional(),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("ADMIN", "PRODUCTION");
    const { id } = await params;
    const { stageTemplateId, action, notes } = bodySchema.parse(await req.json());

    const result =
      action === "START"
        ? await startStage(id, stageTemplateId, user.id)
        : await completeStage(id, stageTemplateId, user.id, notes);

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error);
  }
}
