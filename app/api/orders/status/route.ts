import { NextResponse } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createTicketImageToken, sha256, safeEqual } from "@/lib/security";
import { refreshOrderPayment } from "@/lib/payments";
import { WAVE_MERCHANT_PAYMENT_URL } from "@/lib/wave";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const reference = url.searchParams.get("reference") ?? "";
  const access = url.searchParams.get("access") ?? "";
  if (!reference || access.length < 24) return NextResponse.json({ error: "Référence de commande invalide." }, { status: 400 });

  try {
    const order = await prisma.order.findUnique({
      where: { reference },
      include: { user: true, tickets: { include: { ticketType: true }, orderBy: { createdAt: "asc" } } },
    });
    if (!order || !safeEqual(order.accessTokenHash, sha256(access))) {
      return NextResponse.json({ error: "Commande introuvable." }, { status: 404 });
    }

    if (order.status === PaymentStatus.PENDING) await refreshOrderPayment(order.id);
    const current = await prisma.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { user: true, tickets: { include: { ticketType: true }, orderBy: { createdAt: "asc" } } },
    });
    const event = await prisma.eventSettings.findUnique({ where: { id: "event" } });
    const tickets = await Promise.all(current.tickets.map(async (ticket) => {
      const imageToken = await createTicketImageToken(current.id, ticket.id);
      const imagePath = `/api/billets/${encodeURIComponent(ticket.number)}/image?token=${encodeURIComponent(imageToken)}`;
      return {
        id: ticket.id,
        number: ticket.number,
        firstName: ticket.firstName,
        lastName: ticket.lastName,
        type: ticket.ticketType.name,
        price: ticket.price,
        imageUrl: imagePath,
        imageDownloadUrl: `${imagePath}&download=1`,
        pdfUrl: `/api/tickets/${encodeURIComponent(ticket.id)}/pdf?reference=${encodeURIComponent(reference)}&access=${encodeURIComponent(access)}`,
      };
    }));
    return NextResponse.json({
      status: current.status,
      totalAmount: current.totalAmount,
      reference: current.reference,
      paymentUrl: current.status === PaymentStatus.PENDING && !current.waveSessionId ? WAVE_MERCHANT_PAYMENT_URL : null,
      autoVerify: Boolean(current.waveSessionId),
      eventDate: event?.eventDate.toISOString() ?? "2026-12-26T20:00:00.000Z",
      contactPhone: event?.contactPhone ?? "",
      buyer: { firstName: current.user.firstName, lastName: current.user.lastName },
      tickets,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Could not verify order payment", error);
    return NextResponse.json({ error: "La vérification du paiement est momentanément indisponible." }, { status: 503 });
  }
}
