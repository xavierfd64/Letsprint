import { redirect } from "next/navigation";
import { headers } from "next/headers";

import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";

const NAV_ITEMS = [{ href: "/portal/dashboard", label: "My orders" }];

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user || session.user.role !== "CUSTOMER") {
    redirect("/login");
  }

  const pathname = (await headers()).get("x-pathname") ?? "/portal/dashboard";

  return (
    <AppShell navItems={NAV_ITEMS} activePath={pathname} role={session.user.role} userName={session.user.name ?? ""}>
      {children}
    </AppShell>
  );
}
