import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireRole, handleApiError } from "@/lib/api-auth";
import { updateFulfillmentStatus } from "@/lib/services/fulfillment";

const bodySchema = z.object({
  status: z.enum(["PENDING", "SCHEDULED", "IN_TRANSIT", "DELIVERED", "INSTALLED", "COMPLETED"]),
});

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("ADMIN", "STAFF");
    const { id } = await params;
    const { status } = bodySchema.parse(await req.json());
    const fulfillment = await updateFulfillmentStatus(id, status, user.id);
    return NextResponse.json(fulfillment);
  } catch (error) {
    return handleApiError(error);
  }
}
