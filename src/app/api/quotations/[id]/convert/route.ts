import { NextResponse } from "next/server";

import { requireRole, handleApiError } from "@/lib/api-auth";
import { convertQuotationToOrder } from "@/lib/services/quotations";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("ADMIN", "STAFF");
    const { id } = await params;
    const order = await convertQuotationToOrder(id, user.id);
    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
