import { Check, X } from "lucide-react";

import { cn } from "@/lib/utils";

export interface TimelineStep {
  label: string;
  state: "done" | "current" | "upcoming" | "blocked";
}

export function StatusTimeline({ steps }: { steps: TimelineStep[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-1 gap-y-3">
      {steps.map((step, i) => (
        <li key={step.label} className="flex items-center">
          <div className="flex flex-col items-center gap-1 text-center">
            <span
              className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full border text-xs font-medium",
                step.state === "done" && "border-emerald-500 bg-emerald-500 text-white",
                step.state === "current" && "border-primary bg-primary text-primary-foreground",
                step.state === "upcoming" && "border-border bg-background text-muted-foreground",
                step.state === "blocked" && "border-destructive bg-destructive text-destructive-foreground"
              )}
            >
              {step.state === "done" ? <Check className="h-3.5 w-3.5" /> : step.state === "blocked" ? <X className="h-3.5 w-3.5" /> : i + 1}
            </span>
            <span
              className={cn(
                "max-w-20 text-[11px] leading-tight",
                step.state === "upcoming" ? "text-muted-foreground" : "text-foreground font-medium"
              )}
            >
              {step.label}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div className={cn("mx-1 h-px w-6 sm:w-10", step.state === "done" ? "bg-emerald-500" : "bg-border")} />
          )}
        </li>
      ))}
    </ol>
  );
}

const ORDER_STEPS = ["PENDING_APPROVAL", "APPROVED", "IN_PRODUCTION", "READY", "RELEASED", "COMPLETED"] as const;

export function orderTimelineSteps(status: string): TimelineStep[] {
  if (status === "CANCELLED") {
    return ORDER_STEPS.map((s) => ({ label: s.replaceAll("_", " "), state: "blocked" as const }));
  }
  const effectiveStatus = status === "ON_HOLD" ? "APPROVED" : status;
  const idx = ORDER_STEPS.indexOf(effectiveStatus as (typeof ORDER_STEPS)[number]);
  return ORDER_STEPS.map((s, i) => ({
    label: s.replaceAll("_", " "),
    state: status === "ON_HOLD" && s === "APPROVED" ? "blocked" : i < idx ? "done" : i === idx ? "current" : "upcoming",
  }));
}

const JOB_ORDER_STEPS = ["PENDING", "IN_PRODUCTION", "QC", "READY", "RELEASED", "COMPLETED"] as const;

export function jobOrderTimelineSteps(status: string): TimelineStep[] {
  if (status === "ON_HOLD") {
    return JOB_ORDER_STEPS.map((s) => ({ label: s.replaceAll("_", " "), state: "blocked" as const }));
  }
  const effectiveStatus = status === "IN_DESIGN" ? "IN_PRODUCTION" : status === "REWORK" ? "QC" : status;
  const idx = JOB_ORDER_STEPS.indexOf(effectiveStatus as (typeof JOB_ORDER_STEPS)[number]);
  return JOB_ORDER_STEPS.map((s, i) => ({
    label: status === "REWORK" && s === "QC" ? "Rework" : s.replaceAll("_", " "),
    state: i < idx ? "done" : i === idx ? "current" : "upcoming",
  }));
}
