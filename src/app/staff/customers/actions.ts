"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";

export async function createCustomerAction(formData: FormData) {
  const user = await requireRole("ADMIN", "STAFF");
  const name = String(formData.get("name") ?? "");
  const company = String(formData.get("company") ?? "") || undefined;
  const contactInfo = String(formData.get("contactInfo") ?? "") || undefined;
  if (!name) return;

  const customer = await prisma.customer.create({ data: { name, company, contactInfo } });
  await writeAuditLog({
    userId: user.id,
    action: "CUSTOMER_CREATED",
    entityType: "Customer",
    entityId: customer.id,
    after: customer,
  });
  revalidatePath("/staff/customers");
}
