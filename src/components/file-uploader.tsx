"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const TYPE_LABELS: Record<string, string> = {
  CUSTOMER_FILE: "Customer file",
  DESIGN_DRAFT: "Design draft",
  APPROVED_DESIGN: "Approved design",
  PRODUCTION_FILE: "Production file",
  QC_EVIDENCE: "QC evidence",
  PAYMENT_PROOF: "Payment proof",
};

export function FileUploader({
  jobOrderId,
  quotationId,
  allowedTypes,
  defaultType,
}: {
  jobOrderId?: string;
  quotationId?: string;
  allowedTypes: string[];
  defaultType: string;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const formData = new FormData(e.currentTarget);
    if (jobOrderId) formData.set("jobOrderId", jobOrderId);
    if (quotationId) formData.set("quotationId", quotationId);

    const res = await fetch("/api/files", { method: "POST", body: formData });
    setPending(false);
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      setError(body.error ?? "Upload failed");
      return;
    }
    formRef.current?.reset();
    router.refresh();
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2">
      <select name="type" defaultValue={defaultType} className="h-9 rounded-md border border-input bg-background px-3 text-sm">
        {allowedTypes.map((t) => (
          <option key={t} value={t}>
            {TYPE_LABELS[t] ?? t}
          </option>
        ))}
      </select>
      <Input type="file" name="file" required className="w-auto" />
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Uploading..." : "Upload"}
      </Button>
      {error && <span className="text-xs text-destructive">{error}</span>}
    </form>
  );
}
