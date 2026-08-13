import NextAuth from "next-auth";
import { NextResponse } from "next/server";

import { authConfig } from "@/auth.config";
import type { Role } from "@prisma/client";

const { auth } = NextAuth(authConfig);

/** Route-prefix -> roles allowed to access it. First match wins. */
const ROLE_PREFIXES: { prefix: string; roles: Role[] }[] = [
  { prefix: "/admin", roles: ["ADMIN"] },
  { prefix: "/staff", roles: ["ADMIN", "STAFF"] },
  { prefix: "/production", roles: ["ADMIN", "PRODUCTION"] },
  { prefix: "/portal", roles: ["CUSTOMER"] },
];

const ROLE_HOME: Record<Role, string> = {
  ADMIN: "/admin/dashboard",
  STAFF: "/staff/quotations",
  PRODUCTION: "/production/queue",
  CUSTOMER: "/portal/dashboard",
};

export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;
  const role = req.auth?.user?.role;

  if (nextUrl.pathname === "/login") {
    if (isLoggedIn && role) {
      return NextResponse.redirect(new URL(ROLE_HOME[role], nextUrl));
    }
    return NextResponse.next();
  }

  const match = ROLE_PREFIXES.find((r) => nextUrl.pathname.startsWith(r.prefix));
  if (!match) return NextResponse.next();

  if (!isLoggedIn) {
    const loginUrl = new URL("/login", nextUrl);
    loginUrl.searchParams.set("callbackUrl", nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (!role || !match.roles.includes(role)) {
    return NextResponse.redirect(new URL(ROLE_HOME[role ?? "CUSTOMER"], nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/admin/:path*", "/staff/:path*", "/production/:path*", "/portal/:path*", "/login"],
};
