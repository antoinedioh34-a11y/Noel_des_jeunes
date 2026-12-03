import { NextResponse } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/security";

export const runtime = "nodejs";
const csv = (value: string | number) => {
  const text = String(value);
  const safe = typeof value === "string" && /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

export async function GET() {
  const session = await getAdminSession();
  if (!session || session.role === "CHECK_IN") return NextResponse.json({ error: "Accès refusé." }, { status: 401 });
  try {
    const tickets = await prisma.ticket.findMany({
      where: { order: { status: PaymentStatus.PAID } },
      include: { ticketType: true, order: { select: { status: true, createdAt: true } } },
      orderBy: { createdAt: "desc" },
    });
    const rows = [
      ["Numéro", "Prénom", "Nom", "Téléphone", "Catégorie", "Prix FCFA", "Paiement", "Ticket", "Date achat"].map(csv).join(";"),
      ...tickets.map((ticket) => [
        ticket.number, ticket.firstName, ticket.lastName, ticket.phone, ticket.ticketType.name, ticket.price,
        ticket.order.status, ticket.status, ticket.order.createdAt.toISOString(),
      ].map(csv).join(";")),
    ];
    return new NextResponse(`\uFEFF${rows.join("\r\n")}`, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="ventes-noel-des-jeunes.csv"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("CSV export failed", error);
    return NextResponse.json({ error: "Impossible de générer l’export." }, { status: 503 });
  }
}
