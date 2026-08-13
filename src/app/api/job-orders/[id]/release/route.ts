import { NextResponse } from "next/server";

import { requireRole, handleApiError } from "@/lib/api-auth";
import { releaseJobOrder } from "@/lib/services/fulfillment";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("ADMIN", "STAFF");
    const { id } = await params;
    const jobOrder = await releaseJobOrder(id, user.id);
    return NextResponse.json(jobOrder);
  } catch (error) {
    return handleApiError(error);
  }
}
