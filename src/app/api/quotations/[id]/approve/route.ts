import { NextResponse } from "next/server";

import { requireRole, handleApiError } from "@/lib/api-auth";
import { approveQuotation } from "@/lib/services/quotations";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("CUSTOMER", "ADMIN", "STAFF");
    const { id } = await params;
    const quotation = await approveQuotation(id, user.id, user.role);
    return NextResponse.json(quotation);
  } catch (error) {
    return handleApiError(error);
  }
}
