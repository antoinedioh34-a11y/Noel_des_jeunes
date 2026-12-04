import { NextResponse } from "next/server";
import PDFDocument from "pdfkit";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isOrderDownloadToken, safeEqual, sha256 } from "@/lib/security";
import { loadTicketPoster } from "@/lib/ticket-image";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const reference = url.searchParams.get("reference") ?? "";
  const access = url.searchParams.get("access") ?? "";
  if (!reference || access.length < 24) return NextResponse.json({ error: "Accès au billet refusé." }, { status: 401 });

  try {
    const ticket = await prisma.ticket.findUnique({
      where: { id },
      include: { order: true },
    });
    const directAccess = ticket ? safeEqual(ticket.order.accessTokenHash, sha256(access)) : false;
    const lookupAccess = ticket && !directAccess ? await isOrderDownloadToken(access, ticket.orderId) : false;
    if (!ticket || ticket.order.reference !== reference || ticket.order.status !== PaymentStatus.PAID || (!directAccess && !lookupAccess)) {
      return NextResponse.json({ error: "Billet introuvable ou paiement non confirmé." }, { status: 404 });
    }

    const doc = new PDFDocument({ size: [298, 770], margin: 0, info: { Title: `Ticket ${ticket.number}`, Author: "Noël des jeunes - Sibassor" } });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    const completed = new Promise<Buffer>((resolve, reject) => {
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);
    });

    const poster = await loadTicketPoster(request.url);
    doc.rect(0, 0, 298, 770).fill("#061b3a");
    doc.image(poster, 0, 0, { width: 298, height: 530 });
    doc.roundedRect(12, 540, 274, 218, 12).fillAndStroke("#061b3a", "#d9b45b");
    doc.fillColor("#d9b45b").font("Helvetica-Bold").fontSize(8).text("BÉNÉFICIAIRE", 26, 550, { width: 246 });
    doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(14).text(`${ticket.firstName} ${ticket.lastName}`, 26, 563, { width: 246, height: 36, ellipsis: true });
    doc.fillColor("#d9b45b").font("Helvetica-Bold").fontSize(8).text("TÉLÉPHONE", 26, 603, { width: 246 });
    doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(12).text(ticket.phone, 26, 614, { width: 246 });
    doc.fillColor("#d9b45b").font("Helvetica-Bold").fontSize(8).text("DATE D’ACHAT", 26, 638, { width: 246 });
    doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(12).text(ticket.createdAt.toLocaleDateString("fr-FR", { timeZone: "Africa/Dakar", day: "numeric", month: "long", year: "numeric" }), 26, 649, { width: 246 });
    doc.fillColor("#d9b45b").font("Helvetica-Bold").fontSize(8).text("NUMÉRO DU BILLET", 26, 676, { width: 246 });
    doc.fillColor("#f0d384").font("Helvetica-Bold").fontSize(14).text(ticket.number, 26, 687, { width: 246 });
    doc.end();

    const buffer = await completed;
    return new NextResponse(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${ticket.number}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Erreur génération billet:", error);
    return NextResponse.json({ error: "Le billet ne peut pas être généré actuellement." }, { status: 500 });
  }
}
