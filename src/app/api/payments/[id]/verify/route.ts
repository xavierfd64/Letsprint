import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { requireRole, handleApiError } from "@/lib/api-auth";
import { verifyPayment } from "@/lib/services/payments";

const bodySchema = z.object({ approve: z.boolean() });

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireRole("ADMIN", "STAFF");
    const { id } = await params;
    const { approve } = bodySchema.parse(await req.json());
    const payment = await verifyPayment(id, approve, user.id);
    return NextResponse.json(payment);
  } catch (error) {
    return handleApiError(error);
  }
}
