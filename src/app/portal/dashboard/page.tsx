import Link from "next/link";

import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/status-badge";

export default async function PortalDashboardPage() {
  const session = await auth();
  const customer = await prisma.customer.findFirst({
    where: { userId: session!.user.id },
    include: {
      quotations: { orderBy: { createdAt: "desc" } },
      orders: { include: { jobOrders: true }, orderBy: { createdAt: "desc" } },
    },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Welcome, {customer?.name ?? session!.user.name}</h1>

      <Card>
        <CardHeader>
          <CardTitle>My quotations</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {customer?.quotations.map((q) => (
            <Link
              key={q.id}
              href={`/portal/quotations/${q.id}`}
              className="flex items-center justify-between rounded border px-3 py-2 text-sm hover:bg-accent"
            >
              <span>
                {q.quotationNo} — ₱{Number(q.totalAmount).toLocaleString()}
              </span>
              <StatusBadge status={q.status} />
            </Link>
          ))}
          {(!customer || customer.quotations.length === 0) && (
            <p className="text-sm text-muted-foreground">No quotations yet.</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>My orders</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {customer?.orders.map((o) => (
            <Link
              key={o.id}
              href={`/portal/orders/${o.id}`}
              className="flex items-center justify-between rounded border px-3 py-2 text-sm hover:bg-accent"
            >
              <span>
                {o.orderNo} — {o.jobOrders.length} job order{o.jobOrders.length === 1 ? "" : "s"}
              </span>
              <StatusBadge status={o.status} />
            </Link>
          ))}
          {(!customer || customer.orders.length === 0) && (
            <p className="text-sm text-muted-foreground">No orders yet.</p>
          )}
        </CardContent>
      </Card>

    </div>
  );
}
