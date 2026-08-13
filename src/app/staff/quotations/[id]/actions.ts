"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireRole } from "@/lib/api-auth";
import { convertQuotationToOrder } from "@/lib/services/quotations";

export async function convertToOrderAction(quotationId: string) {
  const user = await requireRole("ADMIN", "STAFF");
  const order = await convertQuotationToOrder(quotationId, user.id);
  revalidatePath(`/staff/quotations/${quotationId}`);
  redirect(`/staff/orders/${order.id}`);
}
