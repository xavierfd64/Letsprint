import type { FileAsset, User } from "@prisma/client";

const TYPE_LABELS: Record<string, string> = {
  CUSTOMER_FILE: "Customer file",
  DESIGN_DRAFT: "Design draft",
  APPROVED_DESIGN: "Approved design",
  PRODUCTION_FILE: "Production file",
  QC_EVIDENCE: "QC evidence",
  PAYMENT_PROOF: "Payment proof",
};

export function FileList({ files }: { files: (FileAsset & { uploadedBy: User })[] }) {
  if (files.length === 0) {
    return <p className="text-sm text-muted-foreground">No files uploaded yet.</p>;
  }

  return (
    <ul className="space-y-1.5">
      {files.map((f) => (
        <li key={f.id} className="flex items-center justify-between rounded border px-3 py-2 text-sm">
          <div>
            <a href={f.url} target="_blank" rel="noreferrer" className="font-medium hover:underline">
              {f.fileName}
            </a>
            <p className="text-xs text-muted-foreground">
              {TYPE_LABELS[f.type] ?? f.type} · uploaded by {f.uploadedBy.name}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
