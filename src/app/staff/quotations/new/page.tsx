import { prisma } from "@/lib/prisma";
import { NewQuotationForm } from "./new-quotation-form";

export default async function NewQuotationPage() {
  const customers = await prisma.customer.findMany({ orderBy: { name: "asc" } });

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-xl font-semibold">New quotation</h1>
      <NewQuotationForm customers={customers.map((c) => ({ id: c.id, name: c.name }))} />
    </div>
  );
}
