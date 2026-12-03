import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/security";
import AdminDashboard from "@/components/admin-dashboard";
import AdminLogin from "@/components/admin-login";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getAdminSession();
  if (session?.role === "CHECK_IN") redirect("/controle");
  return session ? <AdminDashboard role={session.role} /> : <AdminLogin />;
}
