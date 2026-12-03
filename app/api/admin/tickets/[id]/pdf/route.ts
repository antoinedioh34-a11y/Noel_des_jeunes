import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAdminSession, createOrderDownloadToken } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session || session.role === "CHECK_IN") return NextResponse.json({ error: "Accès refusé." }, { status: 401 });
  const { id } = await context.params;
  const ticket = await prisma.ticket.findUnique({ where: { id }, select: { id: true, orderId: true, order: { select: { reference: true, status: true } } } });
  if (!ticket || ticket.order.status !== "PAID") return NextResponse.json({ error: "Ticket payé introuvable." }, { status: 404 });
  const access = await createOrderDownloadToken(ticket.orderId);
  const target = new URL(`/api/tickets/${encodeURIComponent(ticket.id)}/pdf`, request.url);
  target.searchParams.set("reference", ticket.order.reference);
  target.searchParams.set("access", access);
  return NextResponse.redirect(target);
}
