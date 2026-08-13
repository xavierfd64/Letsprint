import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/prisma";
import { requireRole, handleApiError } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";

export async function GET() {
  try {
    await requireRole("ADMIN", "STAFF");
    const customers = await prisma.customer.findMany({
      include: { user: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(customers);
  } catch (error) {
    return handleApiError(error);
  }
}

const createCustomerSchema = z.object({
  name: z.string().min(1),
  company: z.string().optional(),
  contactInfo: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole("ADMIN", "STAFF");
    const data = createCustomerSchema.parse(await req.json());
    const customer = await prisma.customer.create({ data });
    await writeAuditLog({
      userId: user.id,
      action: "CUSTOMER_CREATED",
      entityType: "Customer",
      entityId: customer.id,
      after: customer,
    });
    return NextResponse.json(customer, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
