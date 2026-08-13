import type { Role } from "@prisma/client";

export type { Role };

export const ROLES: Role[] = ["ADMIN", "STAFF", "PRODUCTION", "CUSTOMER"];

/** Roles that are allowed to see pricing / payment information. */
export const PRICING_VISIBLE_ROLES: Role[] = ["ADMIN", "STAFF", "CUSTOMER"];
