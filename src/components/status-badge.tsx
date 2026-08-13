import { Badge } from "@/components/ui/badge";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline" | "success" | "warning"> = {
  // Quotation
  DRAFT: "secondary",
  SENT: "warning",
  APPROVED: "success",
  REJECTED: "destructive",
  EXPIRED: "outline",
  // Order / JobOrder
  PENDING_APPROVAL: "warning",
  PENDING: "secondary",
  IN_DESIGN: "warning",
  IN_PRODUCTION: "warning",
  READY: "success",
  RELEASED: "success",
  COMPLETED: "success",
  ON_HOLD: "destructive",
  CANCELLED: "destructive",
  QC: "warning",
  REWORK: "destructive",
  // Stage progress
  LOCKED: "outline",
  IN_PROGRESS: "warning",
  // Payment
  PENDING_VERIFICATION: "warning",
  VERIFIED: "success",
  // QC
  PASS: "success",
  FAIL: "destructive",
  // Fulfillment
  SCHEDULED: "warning",
  IN_TRANSIT: "warning",
  DELIVERED: "success",
  INSTALLED: "success",
};

export function StatusBadge({ status }: { status: string }) {
  const variant = STATUS_VARIANT[status] ?? "outline";
  return <Badge variant={variant}>{status.replaceAll("_", " ")}</Badge>;
}
