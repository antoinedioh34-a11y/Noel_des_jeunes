import { NextResponse } from "next/server";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isOrderDownloadToken, legacyTicketQrToken, safeEqual, sha256, signedTicketQrToken } from "@/lib/security";

export const runtime = "nodejs";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const reference = url.searchParams.get("reference") ?? "";
  const access = url.searchParams.get("access") ?? "";
  if (!reference || access.length < 24) return NextResponse.json({ error: "Accès au billet refusé." }, { status: 401 });

  const ticket = await prisma.ticket.findUnique({
    where: { id },
    include: { ticketType: true, order: { include: { user: true } } },
  });
  const directAccess = ticket ? safeEqual(ticket.order.accessTokenHash, sha256(access)) : false;
  const lookupAccess = ticket && !directAccess ? await isOrderDownloadToken(access, ticket.orderId) : false;
  if (!ticket || ticket.order.reference !== reference || ticket.order.status !== PaymentStatus.PAID || (!directAccess && !lookupAccess)) {
    return NextResponse.json({ error: "Billet introuvable ou paiement non confirmé." }, { status: 404 });
  }

  let qrToken = legacyTicketQrToken(ticket.id);
  if (!safeEqual(ticket.qrTokenHash, sha256(qrToken))) {
    try {
      qrToken = signedTicketQrToken(ticket.number);
    } catch (error) {
      console.error("Ticket QR signing is unavailable", { ticketNumber: ticket.number, error });
      return NextResponse.json({ error: "Le billet ne peut pas être généré actuellement." }, { status: 503 });
    }
    if (!safeEqual(ticket.qrTokenHash, sha256(qrToken))) {
      return NextResponse.json({ error: "Le billet ne peut pas être validé." }, { status: 409 });
    }
  }
  const qrData = await QRCode.toDataURL(qrToken, { errorCorrectionLevel: "H", margin: 1, width: 280 });
  const qrBuffer = Buffer.from(qrData.split(",")[1], "base64");
  const event = await prisma.eventSettings.findUnique({ where: { id: "event" } });
  const eventDate = event?.eventDate ?? new Date("2026-12-26T20:00:00.000Z");
  const dateLabel = eventDate.toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Africa/Dakar" });
  const timeLabel = eventDate.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Dakar" });
  const location = event?.location ?? "Paroisse Saint Joseph Ouvrier de Sibassor";
  const doc = new PDFDocument({ size: [298, 420], margin: 24, info: { Title: `Ticket ${ticket.number}`, Author: "Noël des jeunes - Sibassor" } });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const completed = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  doc.rect(0, 0, 298, 420).fill("#061b3a");
  doc.rect(0, 0, 298, 8).fill("#d9b45b");
  doc.circle(149, 56, 38).fill("#ffffff");
  const logo = `${process.cwd()}/public/image/WhatsApp Image 2026-12-03 at 09.56.35.jpeg`;
  doc.image(logo, 115, 22, { fit: [68, 68] });
  doc.fillColor("#f0d384").font("Helvetica-Bold").fontSize(9).text("PAROISSE SAINT JOSEPH OUVRIER", 24, 104, { width: 250, align: "center" });
  doc.fillColor("#ffffff").font("Times-Bold").fontSize(20).text("NOËL DES JEUNES", 24, 125, { width: 250, align: "center" });
  doc.fillColor("#c6d1df").font("Helvetica").fontSize(9).text(`${dateLabel.toLocaleUpperCase("fr-FR")} · À PARTIR DE ${timeLabel}`, 24, 153, { width: 250, align: "center" });
  doc.fillColor("#c6d1df").font("Helvetica").fontSize(7).text(location, 24, 167, { width: 250, align: "center", height: 12, ellipsis: true });
  doc.moveTo(40, 183).lineTo(258, 183).lineWidth(.7).strokeColor("#d9b45b").stroke();
  doc.fillColor("#92a3bb").font("Helvetica").fontSize(8).text("BÉNÉFICIAIRE", 34, 200);
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(16).text(`${ticket.firstName} ${ticket.lastName}`, 34, 213, { width: 225 });
  doc.fillColor("#92a3bb").font("Helvetica").fontSize(8).text("TÉLÉPHONE", 34, 245);
  doc.fillColor("#ffffff").font("Helvetica").fontSize(11).text(ticket.phone, 34, 258);
  doc.fillColor("#92a3bb").font("Helvetica").fontSize(8).text("CATÉGORIE", 34, 283);
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(11).text(ticket.ticketType.name, 34, 296);
  doc.fillColor("#92a3bb").font("Helvetica").fontSize(8).text("PRIX PAYÉ", 34, 321);
  doc.fillColor("#f0d384").font("Helvetica-Bold").fontSize(11).text(`${ticket.price.toLocaleString("fr-FR")} FCFA`, 34, 334);
  doc.image(qrBuffer, 184, 237, { fit: [82, 82] });
  doc.fillColor("#ffffff").font("Courier-Bold").fontSize(8).text(ticket.number, 24, 365, { width: 250, align: "center" });
  doc.roundedRect(82, 384, 134, 20, 10).lineWidth(.8).strokeColor("#d9b45b").stroke();
  doc.fillColor("#f0d384").font("Helvetica-Bold").fontSize(8).text("TICKET OFFICIEL", 82, 390, { width: 134, align: "center" });
  doc.end();

  const buffer = await completed;
  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${ticket.number}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
