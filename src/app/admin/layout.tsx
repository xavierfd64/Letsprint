import { redirect } from "next/navigation";
import { headers } from "next/headers";

import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";

const NAV_ITEMS = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/staff/quotations", label: "Quotations" },
  { href: "/staff/customers", label: "Customers" },
  { href: "/admin/workflow-templates", label: "Workflow Templates" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/audit-log", label: "Audit Log" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    redirect("/login");
  }

  const pathname = (await headers()).get("x-pathname") ?? "/admin/dashboard";

  return (
    <AppShell navItems={NAV_ITEMS} activePath={pathname} role={session.user.role} userName={session.user.name ?? ""}>
      {children}
    </AppShell>
  );
}
