import Link from "next/link";
import type { Prisma } from "@prisma/client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  recordPaymentAction,
  verifyPaymentAction,
  createPaymentExceptionAction,
  createJobOrderAction,
  createFulfillmentAction,
  updateFulfillmentStatusAction,
  releaseJobOrderAction,
} from "@/app/staff/orders/[id]/actions";

const orderDetailInclude = {
  customer: true,
  quotation: { include: { items: true } },
  jobOrders: {
    include: {
      workflowTemplate: true,
      stageProgresses: { include: { stageTemplate: true } },
      fulfillments: true,
    },
  },
  payments: true,
  paymentExceptions: true,
} satisfies Prisma.OrderInclude;

type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof orderDetailInclude }>;

export function OrderDetail({
  order,
  workflowTemplates,
  canManageExceptions,
  basePath,
}: {
  order: OrderWithRelations;
  workflowTemplates: { id: string; name: string }[];
  canManageExceptions: boolean;
  basePath: string;
}) {
  const verifiedTotal = order.payments
    .filter((p) => p.status === "VERIFIED")
    .reduce((sum, p) => sum + Number(p.amount), 0);
  const totalDue = order.quotation ? Number(order.quotation.totalAmount) : 0;
  const balance = totalDue - verifiedTotal;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">{order.orderNo}</h1>
          <p className="text-sm text-muted-foreground">
            {order.customer.name}
            {order.customer.company ? ` — ${order.customer.company}` : ""}
          </p>
        </div>
        <StatusBadge status={order.status} />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Total due</CardTitle>
          </CardHeader>
          <CardContent className="text-lg font-semibold">₱{totalDue.toLocaleString()}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Verified payments</CardTitle>
          </CardHeader>
          <CardContent className="text-lg font-semibold">₱{verifiedTotal.toLocaleString()}</CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">Balance</CardTitle>
          </CardHeader>
          <CardContent className="text-lg font-semibold">₱{Math.max(balance, 0).toLocaleString()}</CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Payments</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Amount</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {order.payments.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>₱{Number(p.amount).toLocaleString()}</TableCell>
                  <TableCell>{p.type}</TableCell>
                  <TableCell>{p.method}</TableCell>
                  <TableCell>
                    <StatusBadge status={p.status} />
                  </TableCell>
                  <TableCell>
                    {p.status === "PENDING_VERIFICATION" && (
                      <div className="flex gap-2">
                        <form action={verifyPaymentAction.bind(null, order.id, p.id, true)}>
                          <Button type="submit" size="sm">
                            Verify
                          </Button>
                        </form>
                        <form action={verifyPaymentAction.bind(null, order.id, p.id, false)}>
                          <Button type="submit" size="sm" variant="outline">
                            Reject
                          </Button>
                        </form>
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {order.payments.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-6">
                    No payments recorded yet.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>

          <form action={recordPaymentAction.bind(null, order.id)} className="grid gap-2 sm:grid-cols-4">
            <Input name="amount" type="number" min={0} step="0.01" placeholder="Amount" required />
            <select
              name="type"
              required
              className="h-9 rounded-md border border-input bg-background px-3 text-sm"
              defaultValue="PARTIAL"
            >
              <option value="PARTIAL">Partial</option>
              <option value="FULL">Full</option>
              <option value="TERMS_INVOICE">Terms invoice</option>
            </select>
            <Input name="method" placeholder="Method (e.g. Bank transfer)" required />
            <Button type="submit">Record payment</Button>
          </form>
        </CardContent>
      </Card>

      {canManageExceptions && (
        <Card>
          <CardHeader>
            <CardTitle>Payment exceptions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {order.paymentExceptions.map((exception) => (
              <div key={exception.id} className="rounded-md border p-3 text-sm">
                <span className="font-medium">{exception.type}</span>
                {exception.notes ? ` — ${exception.notes}` : ""}
              </div>
            ))}
            {order.paymentExceptions.length === 0 && (
              <p className="text-sm text-muted-foreground">No exceptions on file.</p>
            )}
            <form action={createPaymentExceptionAction.bind(null, order.id)} className="grid gap-2 sm:grid-cols-3">
              <select
                name="type"
                required
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                defaultValue="GOVERNMENT"
              >
                <option value="GOVERNMENT">Government</option>
                <option value="LARGE_ACCOUNT">Large account</option>
                <option value="OTHER">Other</option>
              </select>
              <Input name="notes" placeholder="Notes" className="sm:col-span-1" />
              <Button type="submit" variant="outline">
                Grant exception
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Job orders</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {order.jobOrders.map((jo) => (
            <div key={jo.id} className="rounded-md border p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  {basePath.startsWith("/admin") ? (
                    <Link href={`/production/job-orders/${jo.id}`} className="font-medium hover:underline">
                      {jo.jobOrderNo}
                    </Link>
                  ) : (
                    <span className="font-medium">{jo.jobOrderNo}</span>
                  )}
                  <p className="text-sm text-muted-foreground">
                    {jo.productType} × {jo.quantity} — {jo.workflowTemplate.name} workflow
                  </p>
                </div>
                <StatusBadge status={jo.status} />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {jo.stageProgresses
                  .sort((a, b) => a.stageTemplate.sequenceOrder - b.stageTemplate.sequenceOrder)
                  .map((sp) => (
                    <span
                      key={sp.id}
                      className="rounded-full border px-2 py-0.5 text-xs"
                      title={sp.status}
                    >
                      {sp.stageTemplate.name}: {sp.status.replaceAll("_", " ")}
                    </span>
                  ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(jo.status === "READY" || jo.status === "ON_HOLD") && (
                  <form action={releaseJobOrderAction.bind(null, order.id, jo.id)}>
                    <Button type="submit" size="sm">
                      {jo.status === "ON_HOLD" ? "Retry release" : "Release"}
                    </Button>
                  </form>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-muted-foreground">Fulfillment</p>
                {jo.fulfillments.map((f) => (
                  <div key={f.id} className="flex items-center justify-between rounded border px-3 py-2 text-sm">
                    <span>
                      {f.method} {f.trackingNumber ? `— ${f.trackingNumber}` : ""}
                    </span>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={f.status} />
                      {f.status !== "COMPLETED" && (
                        <form
                          action={updateFulfillmentStatusAction.bind(
                            null,
                            order.id,
                            f.id,
                            nextFulfillmentStatus(f.status)
                          )}
                        >
                          <Button type="submit" size="sm" variant="outline">
                            Mark {nextFulfillmentStatus(f.status).replaceAll("_", " ")}
                          </Button>
                        </form>
                      )}
                    </div>
                  </div>
                ))}
                {jo.fulfillments.length === 0 && (jo.status === "RELEASED" || jo.status === "READY") && (
                  <form action={createFulfillmentAction.bind(null, order.id, jo.id)} className="grid gap-2 sm:grid-cols-3">
                    <select
                      name="method"
                      required
                      className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                      defaultValue="PICKUP"
                    >
                      <option value="PICKUP">Pickup</option>
                      <option value="DELIVERY">Delivery</option>
                      <option value="INSTALLATION">Installation</option>
                    </select>
                    <Input name="trackingNumber" placeholder="Tracking # (optional)" />
                    <Button type="submit" size="sm" variant="outline">
                      Add fulfillment
                    </Button>
                  </form>
                )}
              </div>
            </div>
          ))}
          {order.jobOrders.length === 0 && (
            <p className="text-sm text-muted-foreground">No job orders yet.</p>
          )}

          <form action={createJobOrderAction.bind(null, order.id)} className="grid gap-2 rounded-md border p-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Product type</Label>
              <Input name="productType" required />
            </div>
            <div className="space-y-2">
              <Label>Description</Label>
              <Input name="description" required />
            </div>
            <div className="space-y-2">
              <Label>Quantity</Label>
              <Input name="quantity" type="number" min={1} defaultValue={1} required />
            </div>
            <div className="space-y-2">
              <Label>Workflow template</Label>
              <select
                name="workflowTemplateId"
                required
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                defaultValue=""
              >
                <option value="" disabled>
                  Select workflow
                </option>
                {workflowTemplates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Deadline (optional)</Label>
              <Input name="deadline" type="date" />
            </div>
            <div className="sm:col-span-2">
              <Button type="submit">Create job order</Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

function nextFulfillmentStatus(
  current: "PENDING" | "SCHEDULED" | "IN_TRANSIT" | "DELIVERED" | "INSTALLED" | "COMPLETED"
) {
  const order: (typeof current)[] = ["PENDING", "SCHEDULED", "IN_TRANSIT", "DELIVERED", "INSTALLED", "COMPLETED"];
  const idx = order.indexOf(current);
  return order[Math.min(idx + 1, order.length - 1)];
}
