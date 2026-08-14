"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";

import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/api-auth";
import { writeAuditLog } from "@/lib/audit";
import type { Role } from "@prisma/client";

export async function createUserAction(formData: FormData) {
  const admin = await requireRole("ADMIN");
  const name = String(formData.get("name") ?? "");
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const role = formData.get("role") as Role;
  if (!name || !email || password.length < 6) return;

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: { name, email, passwordHash, role },
    select: { id: true, name: true, email: true, role: true },
  });

  await writeAuditLog({
    userId: admin.id,
    action: "USER_CREATED",
    entityType: "User",
    entityId: user.id,
    after: user,
  });

  revalidatePath("/admin/users");
}

export async function updateUserRoleAction(userId: string, formData: FormData) {
  const admin = await requireRole("ADMIN");
  const role = formData.get("role") as Role;
  const before = await prisma.user.findUnique({ where: { id: userId } });
  const updated = await prisma.user.update({ where: { id: userId }, data: { role } });

  await writeAuditLog({
    userId: admin.id,
    action: "USER_ROLE_UPDATED",
    entityType: "User",
    entityId: userId,
    before: before ? { role: before.role } : undefined,
    after: { role: updated.role },
  });

  revalidatePath("/admin/users");
}
