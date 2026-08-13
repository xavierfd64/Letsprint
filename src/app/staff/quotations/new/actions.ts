"use server";

import { redirect } from "next/navigation";

import { requireRole } from "@/lib/api-auth";
import { createQuotation } from "@/lib/services/quotations";

export async function createQuotationAction(
  _prevState: { error?: string } | undefined,
  formData: FormData
): Promise<{ error?: string }> {
  const user = await requireRole("ADMIN", "STAFF");

  const customerId = String(formData.get("customerId") ?? "");
  const productTypes = formData.getAll("productType") as string[];
  const descriptions = formData.getAll("description") as string[];
  const quantities = formData.getAll("quantity") as string[];
  const unitPrices = formData.getAll("unitPrice") as string[];

  const items = productTypes.map((productType, i) => ({
    productType,
    description: descriptions[i],
    quantity: quantities[i],
    unitPrice: unitPrices[i],
  }));

  let quotationId: string;
  try {
    const quotation = await createQuotation({ customerId, items }, user.id);
    quotationId = quotation.id;
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to create quotation" };
  }

  redirect(`/staff/quotations/${quotationId}`);
}
