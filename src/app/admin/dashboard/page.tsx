import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default async function AdminDashboardPage() {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [openQuotations, activeOrders, activeJobOrders, onHoldOrders, qcFailsThisWeek] = await Promise.all([
    prisma.quotation.count({ where: { status: { in: ["DRAFT", "SENT"] } } }),
    prisma.order.count({ where: { status: { notIn: ["COMPLETED", "CANCELLED"] } } }),
    prisma.jobOrder.count({ where: { status: { notIn: ["COMPLETED"] } } }),
    prisma.order.count({ where: { jobOrders: { some: { status: "ON_HOLD" } } } }),
    prisma.qCRecord.count({ where: { result: "FAIL", inspectedAt: { gte: sevenDaysAgo } } }),
  ]);

  const stats = [
    { label: "Open quotations", value: openQuotations },
    { label: "Active orders", value: activeOrders },
    { label: "Active job orders", value: activeJobOrders },
    { label: "On-hold orders (payment)", value: onHoldOrders },
    { label: "QC fails this week", value: qcFailsThisWeek },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Admin dashboard</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-normal text-muted-foreground">{s.label}</CardTitle>
            </CardHeader>
            <CardContent className="text-3xl font-semibold">{s.value}</CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
