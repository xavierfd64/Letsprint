import { NextResponse } from "next/server";

import { requireRole, handleApiError } from "@/lib/api-auth";
import { completeRework } from "@/lib/services/rework";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("ADMIN", "PRODUCTION");
    const { id } = await params;
    const rework = await completeRework(id, user.id);
    return NextResponse.json(rework);
  } catch (error) {
    return handleApiError(error);
  }
}
