"use server";

import { revalidatePath } from "next/cache";

import { requireRole } from "@/lib/api-auth";
import { recordPayment, verifyPayment } from "@/lib/services/payments";
import { createPaymentException } from "@/lib/services/payment-exceptions";
import { createJobOrder } from "@/lib/services/job-orders";
import { createFulfillment, updateFulfillmentStatus, releaseJobOrder } from "@/lib/services/fulfillment";

export async function recordPaymentAction(orderId: string, formData: FormData) {
  const user = await requireRole("ADMIN", "STAFF");
  await recordPayment(
    {
      orderId,
      amount: String(formData.get("amount") ?? "0"),
      type: formData.get("type") as "PARTIAL" | "FULL" | "TERMS_INVOICE",
      method: String(formData.get("method") ?? ""),
    },
    user.id
  );
  revalidatePath(`/staff/orders/${orderId}`);
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function verifyPaymentAction(orderId: string, paymentId: string, approve: boolean) {
  const user = await requireRole("ADMIN", "STAFF");
  await verifyPayment(paymentId, approve, user.id);
  revalidatePath(`/staff/orders/${orderId}`);
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function createPaymentExceptionAction(orderId: string, formData: FormData) {
  const user = await requireRole("ADMIN");
  await createPaymentException(
    {
      orderId,
      type: formData.get("type") as "GOVERNMENT" | "LARGE_ACCOUNT" | "OTHER",
      notes: String(formData.get("notes") ?? "") || undefined,
    },
    user.id
  );
  revalidatePath(`/staff/orders/${orderId}`);
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function createJobOrderAction(orderId: string, formData: FormData) {
  const user = await requireRole("ADMIN", "STAFF");
  await createJobOrder(
    {
      orderId,
      productType: String(formData.get("productType") ?? ""),
      description: String(formData.get("description") ?? ""),
      quantity: String(formData.get("quantity") ?? "1"),
      workflowTemplateId: String(formData.get("workflowTemplateId") ?? ""),
      deadline: String(formData.get("deadline") ?? "") || undefined,
    },
    user.id
  );
  revalidatePath(`/staff/orders/${orderId}`);
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function createFulfillmentAction(orderId: string, jobOrderId: string, formData: FormData) {
  const user = await requireRole("ADMIN", "STAFF");
  await createFulfillment(
    {
      jobOrderId,
      method: formData.get("method") as "PICKUP" | "DELIVERY" | "INSTALLATION",
      trackingNumber: String(formData.get("trackingNumber") ?? "") || undefined,
    },
    user.id
  );
  revalidatePath(`/staff/orders/${orderId}`);
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function updateFulfillmentStatusAction(
  orderId: string,
  fulfillmentId: string,
  status: "PENDING" | "SCHEDULED" | "IN_TRANSIT" | "DELIVERED" | "INSTALLED" | "COMPLETED"
) {
  const user = await requireRole("ADMIN", "STAFF");
  await updateFulfillmentStatus(fulfillmentId, status, user.id);
  revalidatePath(`/staff/orders/${orderId}`);
  revalidatePath(`/admin/orders/${orderId}`);
}

export async function releaseJobOrderAction(orderId: string, jobOrderId: string) {
  const user = await requireRole("ADMIN", "STAFF");
  await releaseJobOrder(jobOrderId, user.id);
  revalidatePath(`/staff/orders/${orderId}`);
  revalidatePath(`/admin/orders/${orderId}`);
}
