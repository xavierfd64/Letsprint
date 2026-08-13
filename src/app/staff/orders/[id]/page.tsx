import { notFound } from "next/navigation";
import Link from "next/link";

import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { OrderDetail } from "@/components/order-detail";

export default async function StaffOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await auth();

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
      <Link href="/staff/orders" className="text-sm text-muted-foreground hover:underline">
        ← Back to orders
      </Link>
      <OrderDetail
        order={order}
        workflowTemplates={workflowTemplates}
        canManageExceptions={session?.user.role === "ADMIN"}
        basePath="/staff/orders"
      />
    </div>
  );
}
