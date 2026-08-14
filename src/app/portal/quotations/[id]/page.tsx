import { notFound } from "next/navigation";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { approveQuotationAction, rejectQuotationAction } from "./actions";

export default async function PortalQuotationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();

  const quotation = await prisma.quotation.findUnique({
    where: { id },
    include: { customer: true, items: true },
  });
  if (!quotation) notFound();
  if (quotation.customer.userId !== session!.user.id) throw new ApiError(403, "Forbidden");

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{quotation.quotationNo}</h1>
        <StatusBadge status={quotation.status} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Items</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>Description</TableHead>
                <TableHead>Qty</TableHead>
                <TableHead>Unit price</TableHead>
                <TableHead>Subtotal</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {quotation.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>{item.productType}</TableCell>
                  <TableCell>{item.description}</TableCell>
                  <TableCell>{item.quantity}</TableCell>
                  <TableCell>₱{Number(item.unitPrice).toLocaleString()}</TableCell>
                  <TableCell>₱{Number(item.subtotal).toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <div className="flex justify-end p-4 text-sm font-semibold">
            Total: ₱{Number(quotation.totalAmount).toLocaleString()}
          </div>
        </CardContent>
      </Card>

      {quotation.status === "SENT" && (
        <div className="flex gap-2">
          <form action={approveQuotationAction.bind(null, quotation.id)}>
            <Button type="submit">Approve quotation</Button>
          </form>
          <form action={rejectQuotationAction.bind(null, quotation.id)}>
            <Button type="submit" variant="outline">
              Reject
            </Button>
          </form>
        </div>
      )}
      {quotation.status === "APPROVED" && (
        <p className="text-sm text-muted-foreground">You approved this quotation. Our team will follow up with your order.</p>
      )}
      {quotation.status === "REJECTED" && (
        <p className="text-sm text-destructive">You rejected this quotation.</p>
      )}
    </div>
  );
}
