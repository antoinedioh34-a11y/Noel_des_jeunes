import { NextResponse } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { renderTicketPng } from "@/lib/ticket-image";
import { isTicketImageToken, signedTicketQrToken } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ numero: string }> }) {
  const { numero } = await context.params;
  const token = new URL(request.url).searchParams.get("token") ?? "";
  if (!/^NDJ-\d{4}-\d{6,}$/.test(numero) || token.length < 24 || token.length > 2048) {
    return NextResponse.json({ error: "Lien de billet invalide." }, { status: 401 });
  }

  try {
    const ticket = await prisma.ticket.findUnique({
      where: { number: numero },
      include: { order: { include: { user: true } } },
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
      buyerName: `${ticket.order.user.firstName} ${ticket.order.user.lastName}`,
      buyerPhone: ticket.order.user.phone,
      purchaseDate: ticket.order.createdAt,
      qrToken: signedTicketQrToken(ticket.number),
    });
    return new NextResponse(new Uint8Array(image), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `inline; filename="${ticket.number}.png"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Ticket PNG generation failed", { ticketNumber: numero, error });
    return NextResponse.json({ error: "Le billet ne peut pas être généré actuellement." }, { status: 503 });
  }
}
