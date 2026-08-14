import { notFound } from "next/navigation";

import { prisma } from "@/lib/prisma";
import { canOrderStartProduction } from "@/lib/services/orders";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/status-badge";
import { FileList } from "@/components/file-list";
import { FileUploader } from "@/components/file-uploader";
import { startStageAction, completeStageAction, recordQcAction, completeReworkAction } from "./actions";

export default async function ProductionJobOrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const jobOrder = await prisma.jobOrder.findUnique({
    where: { id },
    include: {
      workflowTemplate: true,
      stageProgresses: {
        include: { stageTemplate: true, assignedUser: true },
        orderBy: { stageTemplate: { sequenceOrder: "asc" } },
      },
      qcRecords: { include: { inspectedBy: true }, orderBy: { inspectedAt: "desc" } },
      reworkRecords: { orderBy: { createdAt: "desc" } },
      files: { include: { uploadedBy: true } },
    },
  });
  if (!jobOrder) notFound();

  const activeStage = jobOrder.stageProgresses.find((s) => s.status === "IN_PROGRESS");
  const pendingRework = jobOrder.reworkRecords.find((r) => r.status !== "COMPLETED");
  const isFirstStage = jobOrder.status === "PENDING";
  const paymentGateOpen = isFirstStage ? await canOrderStartProduction(jobOrder.orderId) : true;

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">{jobOrder.jobOrderNo}</h1>
          <p className="text-sm text-muted-foreground">
            {jobOrder.productType} × {jobOrder.quantity} — {jobOrder.workflowTemplate.name}
          </p>
          <p className="text-sm text-muted-foreground">{jobOrder.description}</p>
        </div>
        <StatusBadge status={jobOrder.status} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Stages</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {jobOrder.stageProgresses.map((sp) => (
            <div key={sp.id} className="flex items-center justify-between rounded border px-3 py-2 text-sm">
              <div>
                <span className="font-medium">{sp.stageTemplate.name}</span>
                {sp.stageTemplate.requiresQC && <span className="ml-2 text-xs text-muted-foreground">(QC required)</span>}
                {sp.assignedUser && (
                  <span className="ml-2 text-xs text-muted-foreground">assigned: {sp.assignedUser.name}</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={sp.status} />
                {sp.status === "READY" && (isFirstStage ? paymentGateOpen : true) && (
                  <form action={startStageAction.bind(null, jobOrder.id, sp.stageTemplateId)}>
                    <Button type="submit" size="sm">
                      Start
                    </Button>
                  </form>
                )}
                {sp.status === "READY" && isFirstStage && !paymentGateOpen && (
                  <span className="text-xs text-destructive">Awaiting payment</span>
                )}
                {sp.status === "IN_PROGRESS" && !sp.stageTemplate.requiresQC && (
                  <form action={completeStageAction.bind(null, jobOrder.id, sp.stageTemplateId)}>
                    <Button type="submit" size="sm">
                      Complete
                    </Button>
                  </form>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {activeStage?.stageTemplate.requiresQC && (
        <Card>
          <CardHeader>
            <CardTitle>QC entry — {activeStage.stageTemplate.name}</CardTitle>
          </CardHeader>
          <CardContent>
            <form action={recordQcAction.bind(null, jobOrder.id)} className="space-y-3">
              <input type="hidden" name="stageProgressId" value={activeStage.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Quantity checked</Label>
                  <Input name="quantityChecked" type="number" min={1} defaultValue={jobOrder.quantity} required />
                </div>
                <div className="space-y-2">
                  <Label>Quantity failed</Label>
                  <Input name="quantityFailed" type="number" min={0} defaultValue={0} />
                </div>
              </div>
              <div className="space-y-2">
                <Label>Defect description (if failing)</Label>
                <Input name="defectDescription" placeholder="Describe the defect" />
              </div>
              <div className="flex gap-2">
                <Button type="submit" name="result" value="PASS">
                  Record PASS
                </Button>
                <Button type="submit" name="result" value="FAIL" variant="destructive">
                  Record FAIL
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {pendingRework && (
        <Card>
          <CardHeader>
            <CardTitle>Rework required</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm">{pendingRework.description}</p>
            <StatusBadge status={pendingRework.status} />
            {pendingRework.status !== "COMPLETED" && (
              <form action={completeReworkAction.bind(null, jobOrder.id, pendingRework.id)}>
                <Button type="submit" size="sm">
                  Mark rework complete
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>QC history</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {jobOrder.qcRecords.map((qc) => (
            <div key={qc.id} className="rounded border px-3 py-2 text-sm">
              <div className="flex items-center justify-between">
                <StatusBadge status={qc.result} />
                <span className="text-xs text-muted-foreground">by {qc.inspectedBy.name}</span>
              </div>
              <p className="text-xs text-muted-foreground">
                Checked {qc.quantityChecked}, failed {qc.quantityFailed}
                {qc.defectDescription ? ` — ${qc.defectDescription}` : ""}
              </p>
            </div>
          ))}
          {jobOrder.qcRecords.length === 0 && <p className="text-sm text-muted-foreground">No QC records yet.</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Files</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <FileList files={jobOrder.files} />
          <FileUploader
            jobOrderId={jobOrder.id}
            allowedTypes={["PRODUCTION_FILE", "QC_EVIDENCE"]}
            defaultType="PRODUCTION_FILE"
          />
        </CardContent>
      </Card>
    </div>
  );
}
