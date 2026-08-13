import { NextResponse } from "next/server";
import type { Role } from "@prisma/client";
import type { Session } from "next-auth";

import { auth } from "@/auth";

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Throws ApiError(401/403) if the caller isn't logged in / lacks the role. */
export async function requireRole(...roles: Role[]): Promise<Session["user"]> {
  const session = await auth();
  if (!session?.user) throw new ApiError(401, "Not authenticated");
  if (roles.length > 0 && !roles.includes(session.user.role)) {
    throw new ApiError(403, "Forbidden");
  }
  return session.user;
}

export function handleApiError(error: unknown) {
  if (error instanceof ApiError) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }
  if (error && typeof error === "object" && "issues" in error) {
    // Zod error
    return NextResponse.json({ error: "Validation failed", issues: (error as { issues: unknown }).issues }, { status: 400 });
  }
  console.error(error);
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}
