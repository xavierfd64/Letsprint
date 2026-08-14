import { notFound } from "next/navigation";
import Link from "next/link";

import { prisma } from "@/lib/prisma";
import { OrderDetail } from "@/components/order-detail";

export default async function AdminOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      customer: true,
      quotation: { include: { items: true } },
      jobOrders: {
        include: {
          workflowTemplate: true,
          stageProgresses: { include: { stageTemplate: true }, orderBy: { stageTemplate: { sequenceOrder: "asc" } } },
          fulfillments: true,
        },
        orderBy: { createdAt: "asc" },
      },
      payments: { orderBy: { createdAt: "desc" } },
      paymentExceptions: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!order) notFound();

  const workflowTemplates = await prisma.productionWorkflowTemplate.findMany({ orderBy: { name: "asc" } });

  return (
    <div className="space-y-4">
      <Link href="/admin/orders" className="text-sm text-muted-foreground hover:underline">
        ← Back to orders
      </Link>
      <OrderDetail order={order} workflowTemplates={workflowTemplates} canManageExceptions basePath="/admin/orders" />
    </div>
  );
}
