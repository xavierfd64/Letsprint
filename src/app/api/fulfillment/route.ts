import { NextRequest, NextResponse } from "next/server";

import { requireRole, handleApiError } from "@/lib/api-auth";
import { createFulfillment } from "@/lib/services/fulfillment";

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole("ADMIN", "STAFF");
    const body = await req.json();
    const fulfillment = await createFulfillment(body, user.id);
    return NextResponse.json(fulfillment, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
