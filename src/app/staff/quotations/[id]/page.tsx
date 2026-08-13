import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { convertToOrderAction } from "./actions";

export default async function StaffQuotationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const quotation = await prisma.quotation.findUnique({
    where: { id },
    include: { customer: true, items: true, orders: true },
  });
  if (!quotation) notFound();

  return (
    <div className="max-w-3xl space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">{quotation.quotationNo}</h1>
          <p className="text-sm text-muted-foreground">{quotation.customer.name}</p>
        </div>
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

      {quotation.status === "APPROVED" && quotation.orders.length === 0 && (
        <form action={convertToOrderAction.bind(null, quotation.id)}>
          <Button type="submit">Convert to order</Button>
        </form>
      )}

      {quotation.orders.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Already converted to order {quotation.orders[0].orderNo}.
        </p>
      )}
      {quotation.status === "SENT" && (
        <p className="text-sm text-muted-foreground">Waiting for customer approval.</p>
      )}
      {quotation.status === "REJECTED" && (
        <p className="text-sm text-destructive">Customer rejected this quotation.</p>
      )}
    </div>
  );
}
