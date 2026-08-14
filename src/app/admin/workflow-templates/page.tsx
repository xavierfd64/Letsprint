import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { createWorkflowTemplateAction } from "./actions";

export default async function AdminWorkflowTemplatesPage() {
  const templates = await prisma.productionWorkflowTemplate.findMany({
    include: { stages: { orderBy: { sequenceOrder: "asc" } } },
    orderBy: { name: "asc" },
  });

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="lg:col-span-2 space-y-4">
        <h1 className="text-xl font-semibold">Workflow templates</h1>
        {templates.map((t) => (
          <Card key={t.id}>
            <CardHeader>
              <CardTitle>{t.name}</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              {t.stages.map((s) => (
                <Badge key={s.id} variant={s.requiresQC ? "warning" : "outline"}>
                  {s.sequenceOrder}. {s.name}
                  {s.requiresQC ? " (QC)" : ""}
                </Badge>
              ))}
            </CardContent>
          </Card>
        ))}
        {templates.length === 0 && <p className="text-sm text-muted-foreground">No workflow templates yet.</p>}
      </div>
      <Card>
        <CardHeader>
          <CardTitle>New template</CardTitle>
        </CardHeader>
        <CardContent>
          <form action={createWorkflowTemplateAction} className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" name="name" placeholder="Signage" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="stages">Stages (comma-separated, in order)</Label>
              <Input id="stages" name="stages" placeholder="Design, Printing, QC, Packing" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="qcStage">QC stage name</Label>
              <Input id="qcStage" name="qcStage" placeholder="QC" defaultValue="QC" />
            </div>
            <Button type="submit" className="w-full">
              Create template
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
