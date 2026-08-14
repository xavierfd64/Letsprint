import { redirect } from "next/navigation";
import { headers } from "next/headers";

import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";

const NAV_ITEMS = [{ href: "/production/queue", label: "My Queue" }];

export default async function ProductionLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user || (session.user.role !== "PRODUCTION" && session.user.role !== "ADMIN")) {
    redirect("/login");
  }

  const pathname = (await headers()).get("x-pathname") ?? "/production/queue";

  return (
    <AppShell navItems={NAV_ITEMS} activePath={pathname} role={session.user.role} userName={session.user.name ?? ""}>
      {children}
    </AppShell>
  );
}
