import { redirect } from "next/navigation";

import { auth } from "@/auth";

const ROLE_HOME: Record<string, string> = {
  ADMIN: "/admin/dashboard",
  STAFF: "/staff/quotations",
  PRODUCTION: "/production/queue",
  CUSTOMER: "/portal/dashboard",
};

export default async function Home() {
  const session = await auth();
  if (session?.user?.role) {
    redirect(ROLE_HOME[session.user.role]);
  }
  redirect("/login");
}
