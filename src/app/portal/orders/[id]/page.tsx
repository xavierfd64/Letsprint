import { notFound } from "next/navigation";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { ApiError } from "@/lib/api-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { StatusTimeline, orderTimelineSteps, jobOrderTimelineSteps } from "@/components/status-timeline";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { FileUploader } from "@/components/file-uploader";
import { uploadPaymentProofAction, approveDesignAction } from "./actions";

export default async function PortalOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      customer: true,
      quotation: { include: { items: true } },
      payments: { orderBy: { createdAt: "desc" } },
      jobOrders: {
        include: {
          fulfillments: true,
          files: { include: { uploadedBy: true } },
          stageProgresses: { include: { stageTemplate: true } },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!order) notFound();
  if (order.customer.userId !== session!.user.id) throw new ApiError(403, "Forbidden");

  const verifiedTotal = order.payments.filter((p) => p.status === "VERIFIED").reduce((s, p) => s + Number(p.amount), 0);
  const totalDue = order.quotation ? Number(order.quotation.totalAmount) : 0;
  const balance = Math.max(totalDue - verifiedTotal, 0);

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">{order.orderNo}</h1>
        <StatusBadge status={order.status} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Order status</CardTitle>
        </CardHeader>
        <CardContent>
          <StatusTimeline steps={orderTimelineSteps(order.status)} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payment history &amp; balance</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-3 gap-3 text-sm">
            <div>
              <p className="text-muted-foreground">Total due</p>
              <p className="font-semibold">₱{totalDue.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Paid</p>
              <p className="font-semibold">₱{verifiedTotal.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Balance</p>
              <p className="font-semibold">₱{balance.toLocaleString()}</p>
            </div>
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Amount</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {order.payments.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>₱{Number(p.amount).toLocaleString()}</TableCell>
                  <TableCell>{p.type}</TableCell>
                  <TableCell>
                    <StatusBadge status={p.status} />
                  </TableCell>
                </TableRow>
              ))}
              {order.payments.length === 0 && (
                <TableRow>
                  <TableCell colSpan={3} className="text-center text-muted-foreground py-6">
                    No payments yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>

          {balance > 0 && (
            <form action={uploadPaymentProofAction.bind(null, order.id)} className="grid gap-2 sm:grid-cols-4">
              <Input name="amount" type="number" min={0} step="0.01" placeholder="Amount" required />
              <select name="type" required defaultValue="PARTIAL" className="h-9 rounded-md border border-input bg-background px-3 text-sm">
                <option value="PARTIAL">Partial</option>
                <option value="FULL">Full</option>
              </select>
              <Input type="file" name="proof" required className="sm:col-span-1" />
              <Button type="submit">Upload payment proof</Button>
            </form>
          )}
        </CardContent>
      </Card>

      {order.jobOrders.map((jo) => (
        <Card key={jo.id}>
          <CardHeader>
            <CardTitle>
              {jo.jobOrderNo} — {jo.productType} × {jo.quantity}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <StatusTimeline steps={jobOrderTimelineSteps(jo.status)} />

            {jo.fulfillments.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground">Tracking</p>
                {jo.fulfillments.map((f) => (
                  <div key={f.id} className="flex items-center justify-between rounded border px-3 py-2 text-sm">
                    <span>
                      {f.method} {f.trackingNumber ? `— ${f.trackingNumber}` : ""}
                    </span>
                    <StatusBadge status={f.status} />
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted-foreground">Design files</p>
              {jo.files
                .filter((f) => f.type === "DESIGN_DRAFT" || f.type === "APPROVED_DESIGN")
                .map((f) => (
                  <div key={f.id} className="flex items-center justify-between rounded border px-3 py-2 text-sm">
                    <a href={f.url} target="_blank" rel="noreferrer" className="hover:underline">
                      {f.fileName}
                    </a>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={f.type === "APPROVED_DESIGN" ? "APPROVED" : "PENDING"} />
                      {f.type === "DESIGN_DRAFT" && (
                        <form action={approveDesignAction.bind(null, order.id, f.id)}>
                          <Button type="submit" size="sm">
                            Approve
                          </Button>
                        </form>
                      )}
                    </div>
                  </div>
                ))}
              {jo.files.filter((f) => f.type === "DESIGN_DRAFT" || f.type === "APPROVED_DESIGN").length === 0 && (
                <p className="text-sm text-muted-foreground">No design files uploaded yet.</p>
              )}
              <FileUploader jobOrderId={jo.id} allowedTypes={["CUSTOMER_FILE"]} defaultType="CUSTOMER_FILE" />
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
