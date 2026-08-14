"use server";

import { revalidatePath } from "next/cache";

import { requireRole } from "@/lib/api-auth";
import { approveQuotation, rejectQuotation } from "@/lib/services/quotations";

export async function approveQuotationAction(quotationId: string) {
  const user = await requireRole("CUSTOMER");
  await approveQuotation(quotationId, user.id, user.role);
  revalidatePath(`/portal/quotations/${quotationId}`);
  revalidatePath("/portal/dashboard");
}

export async function rejectQuotationAction(quotationId: string) {
  const user = await requireRole("CUSTOMER");
  await rejectQuotation(quotationId, user.id, user.role);
  revalidatePath(`/portal/quotations/${quotationId}`);
  revalidatePath("/portal/dashboard");
}
