import { NextResponse } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createOrderDownloadToken, createTicketImageToken } from "@/lib/security";
import { rateLimit, requestAddress } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!rateLimit(`order-lookup:${requestAddress(request)}`, 8, 10 * 60 * 1000)) {
    return NextResponse.json({ error: "Trop de tentatives. Réessayez plus tard." }, { status: 429 });
  }
  const parsed = z.object({ reference: z.string().trim().min(8).max(60), phone: z.string().trim().min(8).max(20) })
    .safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Référence ou téléphone invalide." }, { status: 400 });
  const phone = parsed.data.phone.replace(/[()\s.-]/g, "");
  try {
    const order = await prisma.order.findFirst({
      where: {
        reference: parsed.data.reference,
        status: PaymentStatus.PAID,
        user: { phone },
      },
      include: { tickets: { include: { ticketType: true }, orderBy: { createdAt: "asc" } } },
    });
    if (!order) return NextResponse.json({ error: "Aucune commande payée ne correspond à ces informations." }, { status: 404 });
    const access = await createOrderDownloadToken(order.id);
    const tickets = await Promise.all(order.tickets.map(async (ticket) => {
      const imageToken = await createTicketImageToken(order.id, ticket.id);
      const imagePath = `/api/billets/${encodeURIComponent(ticket.number)}/image?token=${encodeURIComponent(imageToken)}`;
      return {
        number: ticket.number, firstName: ticket.firstName, lastName: ticket.lastName,
        type: ticket.ticketType.name, price: ticket.price,
        imageUrl: imagePath,
        imageDownloadUrl: `${imagePath}&download=1`,
        pdfUrl: `/api/tickets/${encodeURIComponent(ticket.id)}/pdf?reference=${encodeURIComponent(order.reference)}&access=${encodeURIComponent(access)}`,
      };
    }));
    return NextResponse.json({
      tickets,
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Order lookup failed", error);
    return NextResponse.json({ error: "Recherche momentanément indisponible." }, { status: 503 });
  }
}
