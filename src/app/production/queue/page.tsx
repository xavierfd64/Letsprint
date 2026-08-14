import { prisma } from "@/lib/prisma";
import { auth } from "@/auth";
import { canOrderStartProduction } from "@/lib/services/orders";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import Link from "next/link";
import { startStageAction, completeStageAction } from "./actions";

export default async function ProductionQueuePage() {
  const session = await auth();
  const userId = session!.user.id;

  const stages = await prisma.jobOrderStageProgress.findMany({
    where: {
      status: { in: ["READY", "IN_PROGRESS"] },
      OR: [{ assignedUserId: null }, { assignedUserId: userId }],
    },
    include: {
      stageTemplate: true,
      jobOrder: true,
    },
    orderBy: [{ status: "asc" }, { jobOrder: { deadline: "asc" } }],
  });

  const gateCache = new Map<string, boolean>();
  const rows = [];
  for (const s of stages) {
    const isFirstStage = s.jobOrder.status === "PENDING";
    let gateOpen = true;
    if (isFirstStage) {
      if (!gateCache.has(s.jobOrder.orderId)) {
        gateCache.set(s.jobOrder.orderId, await canOrderStartProduction(s.jobOrder.orderId));
      }
      gateOpen = gateCache.get(s.jobOrder.orderId)!;
    }
    rows.push({ stage: s, isFirstStage, gateOpen });
  }

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">My production queue</h1>
      <div className="grid gap-3">
        {rows.map(({ stage, isFirstStage, gateOpen }) => (
          <Card key={stage.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div>
                <Link href={`/production/job-orders/${stage.jobOrderId}`} className="font-medium hover:underline">
                  {stage.jobOrder.jobOrderNo}
                </Link>
                <p className="text-sm text-muted-foreground">
                  {stage.jobOrder.productType} × {stage.jobOrder.quantity} — stage:{" "}
                  <span className="font-medium text-foreground">{stage.stageTemplate.name}</span>
                </p>
                {isFirstStage && !gateOpen && (
                  <p className="text-xs text-destructive">Blocked: awaiting payment verification / exception.</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={stage.status} />
                {stage.status === "READY" && (!isFirstStage || gateOpen) && (
                  <form action={startStageAction.bind(null, stage.jobOrderId, stage.stageTemplateId)}>
                    <Button type="submit" size="sm">
                      Start
                    </Button>
                  </form>
                )}
                {stage.status === "IN_PROGRESS" && !stage.stageTemplate.requiresQC && (
                  <form action={completeStageAction.bind(null, stage.jobOrderId, stage.stageTemplateId)}>
                    <Button type="submit" size="sm">
                      Complete
                    </Button>
                  </form>
                )}
                {stage.status === "IN_PROGRESS" && stage.stageTemplate.requiresQC && (
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/production/job-orders/${stage.jobOrderId}`}>Enter QC</Link>
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
        {rows.length === 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm text-muted-foreground font-normal">
                Nothing in your queue right now.
              </CardTitle>
            </CardHeader>
          </Card>
        )}
      </div>
    </div>
  );
}
