import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/security";
import TicketControl from "@/components/ticket-control";

export const dynamic = "force-dynamic";

export default async function ControlPage() {
  const session = await getAdminSession();
  if (!session) redirect("/admin");
  return <TicketControl name={session.role === "CHECK_IN" ? "Agent de contrôle" : "Organisateur"} />;
}
