import { NextRequest, NextResponse } from "next/server";

import { requireRole, handleApiError } from "@/lib/api-auth";
import { recordQc } from "@/lib/services/qc";

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole("ADMIN", "PRODUCTION");
    const body = await req.json();
    const result = await recordQc(body, user.id);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
