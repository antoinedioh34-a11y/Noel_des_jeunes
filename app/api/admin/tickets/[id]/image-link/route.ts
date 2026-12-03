import { NextResponse } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createTicketImageToken, getAdminSession } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session || !["ADMIN", "ORGANIZER"].includes(session.role)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  const { id } = await context.params;
  if (!id || id.length > 40) return NextResponse.json({ error: "Billet invalide." }, { status: 400 });

  try {
    const ticket = await prisma.ticket.findUnique({
      where: { id },
      select: { id: true, number: true, orderId: true, order: { select: { status: true } } },
    });
    if (!ticket || ticket.order.status !== PaymentStatus.PAID) {
      return NextResponse.json({ error: "Billet payé introuvable." }, { status: 404 });
    }
    const token = await createTicketImageToken(ticket.orderId, ticket.id);
    return NextResponse.json({
      imageUrl: `/api/billets/${encodeURIComponent(ticket.number)}/image?token=${encodeURIComponent(token)}`,
      expiresIn: 86400,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Could not create ticket image link", { ticketId: id, error });
    return NextResponse.json({ error: "Le lien du billet est momentanément indisponible." }, { status: 503 });
  }
}
