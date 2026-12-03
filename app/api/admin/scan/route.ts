import { NextResponse } from "next/server";
import { TicketStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminSession, sha256, ticketNumberFromSignedQrToken } from "@/lib/security";
import { rateLimit, requestAddress } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session || !["ADMIN", "ORGANIZER", "CHECK_IN"].includes(session.role)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 401 });
  }
  if (!rateLimit(`scan:${requestAddress(request)}`, 100, 60 * 1000)) {
    return NextResponse.json({ error: "Trop de vérifications rapprochées." }, { status: 429 });
  }
  const parsed = z.object({ value: z.string().trim().min(4).max(200) }).safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "QR code ou numéro de ticket invalide." }, { status: 400 });

  try {
    const value = parsed.data.value;
    const signedNumber = ticketNumberFromSignedQrToken(value);
    const ticket = signedNumber
      ? await prisma.ticket.findUnique({
        where: { number: signedNumber },
        include: { ticketType: true },
      })
      : await (async () => {
        const byNumber = await prisma.ticket.findUnique({
          where: { number: value.toUpperCase() },
          include: { ticketType: true },
        });
        if (byNumber) return byNumber;
        return prisma.ticket.findUnique({
          where: { qrTokenHash: sha256(value) },
          include: { ticketType: true },
        });
      })();
    if (!ticket) return NextResponse.json({ result: "INVALID", message: "TICKET INVALIDE OU INEXISTANT." });
    if (ticket.status === TicketStatus.USED) {
      return NextResponse.json({ result: "USED", message: "TICKET DÉJÀ UTILISÉ !", ticket: { number: ticket.number, firstName: ticket.firstName, lastName: ticket.lastName, category: ticket.ticketType.name, usedAt: ticket.usedAt } });
    }
    if (ticket.status !== TicketStatus.VALID) {
      return NextResponse.json({ result: "INVALID", message: "TICKET INVALIDE OU INEXISTANT." });
    }
    const updated = await prisma.ticket.updateMany({
      where: { id: ticket.id, status: TicketStatus.VALID },
      data: { status: TicketStatus.USED, usedAt: new Date(), checkedInById: session.id },
    });
    if (updated.count !== 1) {
      return NextResponse.json({ result: "USED", message: "TICKET DÉJÀ UTILISÉ !" });
    }
    return NextResponse.json({
      result: "VALID", message: "TICKET VALIDE – BIENVENUE !",
      ticket: { number: ticket.number, firstName: ticket.firstName, lastName: ticket.lastName, category: ticket.ticketType.name },
    });
  } catch (error) {
    console.error("Ticket validation failed", error);
    return NextResponse.json({ error: "La vérification du ticket est momentanément indisponible." }, { status: 503 });
  }
}
