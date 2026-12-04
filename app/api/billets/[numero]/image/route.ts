import { NextResponse } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { loadTicketPoster, renderTicketPng } from "@/lib/ticket-image";
import { isTicketImageToken } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ numero: string }> }) {
  const { numero } = await context.params;
  const url = new URL(request.url);
  const token = url.searchParams.get("token") ?? "";
  const download = url.searchParams.get("download") === "1";
  if (!/^NDJ-(?:\d{6,}|\d{4}-\d{6,})$/.test(numero) || token.length < 24 || token.length > 2048) {
    return NextResponse.json({ error: "Lien de billet invalide." }, { status: 401 });
  }

  try {
    const ticket = await prisma.ticket.findUnique({
      where: { number: numero },
      include: { order: true },
    });
    if (!ticket || ticket.order.status !== PaymentStatus.PAID) {
      return NextResponse.json({ error: "Billet introuvable ou paiement non confirmé." }, { status: 404 });
    }
    if (!await isTicketImageToken(token, ticket.orderId, ticket.id)) {
      return NextResponse.json({ error: "Lien de billet invalide ou expiré." }, { status: 401 });
    }

    const image = await renderTicketPng({
      ticketNumber: ticket.number,
      beneficiaryName: `${ticket.firstName} ${ticket.lastName}`,
      phone: ticket.phone,
      purchasedAt: ticket.createdAt,
    }, await loadTicketPoster(request.url));
    return new NextResponse(new Uint8Array(image), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${ticket.number}.png"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Erreur génération billet:", error);
    return NextResponse.json({ error: "Le billet ne peut pas être généré actuellement." }, { status: 500 });
  }
}
