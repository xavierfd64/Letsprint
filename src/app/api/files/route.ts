import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";
import { ApiError, requireRole, handleApiError } from "@/lib/api-auth";
import { getStorageDriver } from "@/lib/storage";
import { writeAuditLog } from "@/lib/audit";

const FILE_TYPES = [
  "CUSTOMER_FILE",
  "DESIGN_DRAFT",
  "APPROVED_DESIGN",
  "PRODUCTION_FILE",
  "QC_EVIDENCE",
  "PAYMENT_PROOF",
] as const;

export async function GET(req: NextRequest) {
  try {
    const user = await requireRole("ADMIN", "STAFF", "PRODUCTION", "CUSTOMER");
    const jobOrderId = req.nextUrl.searchParams.get("jobOrderId") ?? undefined;
    const quotationId = req.nextUrl.searchParams.get("quotationId") ?? undefined;

    const files = await prisma.fileAsset.findMany({
      where: {
        ...(jobOrderId ? { jobOrderId } : {}),
        ...(quotationId ? { quotationId } : {}),
        ...(user.role === "CUSTOMER"
          ? {
              OR: [
                { jobOrder: { order: { customer: { userId: user.id } } } },
                { quotation: { customer: { userId: user.id } } },
              ],
            }
          : {}),
      },
      include: { uploadedBy: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json(files);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole("ADMIN", "STAFF", "PRODUCTION", "CUSTOMER");
    const form = await req.formData();
    const file = form.get("file") as File | null;
    const type = String(form.get("type") ?? "");
    const jobOrderId = String(form.get("jobOrderId") ?? "") || undefined;
    const quotationId = String(form.get("quotationId") ?? "") || undefined;

    if (!file) throw new ApiError(400, "No file provided");
    if (!FILE_TYPES.includes(type as (typeof FILE_TYPES)[number])) throw new ApiError(400, "Invalid file type");

    const saved = await getStorageDriver().save(file);
    const asset = await prisma.fileAsset.create({
      data: {
        jobOrderId,
        quotationId,
        uploadedById: user.id,
        type: type as (typeof FILE_TYPES)[number],
        url: saved.url,
        fileName: saved.fileName,
      },
    });

    await writeAuditLog({
      userId: user.id,
      action: "FILE_UPLOADED",
      entityType: "FileAsset",
      entityId: asset.id,
      after: asset,
    });

    return NextResponse.json(asset, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
