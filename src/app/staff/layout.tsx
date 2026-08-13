import { redirect } from "next/navigation";
import { headers } from "next/headers";

import { auth } from "@/auth";
import { AppShell } from "@/components/app-shell";

const NAV_ITEMS = [
  { href: "/staff/quotations", label: "Quotations" },
  { href: "/staff/orders", label: "Orders" },
  { href: "/staff/customers", label: "Customers" },
];

export default async function StaffLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user || (session.user.role !== "STAFF" && session.user.role !== "ADMIN")) {
    redirect("/login");
  }

  const pathname = (await headers()).get("x-pathname") ?? "/staff/quotations";

  return (
    <AppShell navItems={NAV_ITEMS} activePath={pathname} role={session.user.role} userName={session.user.name ?? ""}>
      {children}
    </AppShell>
  );
}
