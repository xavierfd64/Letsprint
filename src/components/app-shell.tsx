import Link from "next/link";
import type { ReactNode } from "react";
import type { Role } from "@prisma/client";

import { SignOutButton } from "@/components/sign-out-button";
import { cn } from "@/lib/utils";

export interface NavItem {
  href: string;
  label: string;
}

const ROLE_LABEL: Record<Role, string> = {
  ADMIN: "Admin",
  STAFF: "Staff",
  PRODUCTION: "Production",
  CUSTOMER: "Customer",
};

export function AppShell({
  navItems,
  activePath,
  role,
  userName,
  children,
}: {
  navItems: NavItem[];
  activePath: string;
  role: Role;
  userName: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-60 shrink-0 border-r bg-card md:flex md:flex-col">
        <div className="flex h-14 items-center border-b px-4">
          <span className="font-semibold">Letsprint</span>
        </div>
        <nav className="flex-1 space-y-1 p-3">
          {navItems.map((item) => {
            const isActive = activePath === item.href || activePath.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "block rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground/80 hover:bg-accent hover:text-accent-foreground"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t p-3 text-xs text-muted-foreground">
          <p className="font-medium text-foreground">{userName}</p>
          <p>{ROLE_LABEL[role]}</p>
        </div>
      </aside>
      <div className="flex min-h-screen flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b bg-card px-4 md:justify-end">
          <span className="font-semibold md:hidden">Letsprint</span>
          <SignOutButton />
        </header>
        <main className="flex-1 bg-secondary/30 p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
