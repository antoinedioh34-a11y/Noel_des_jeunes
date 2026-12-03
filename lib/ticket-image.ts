import QRCode from "qrcode";
import sharp from "sharp";

type TicketImageDetails = {
  ticketNumber: string;
  beneficiaryName: string;
  buyerName: string;
  buyerPhone: string;
  purchaseDate: Date;
  qrToken: string;
};

function escapeXml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&apos;",
  })[character] ?? character);
}

function wrapText(value: string, maxLength: number): string[] {
  const words = value.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    if (line && line.length + word.length + 1 > maxLength) {
      lines.push(line);
      line = "";
    }
    if (word.length > maxLength) {
      if (line) lines.push(line);
      for (let index = 0; index < word.length; index += maxLength) {
        const part = word.slice(index, index + maxLength);
        if (part.length === maxLength) lines.push(part);
        else line = part;
      }
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(line);
  return lines.length ? lines : ["—"];
}

function textLines(lines: string[], x: number, y: number, color: string): string {
  return lines.map((line, index) => (
    `<text x="${x}" y="${y + index * 56}" fill="${color}" font-family="Arial, Helvetica, sans-serif" font-size="46" font-weight="600">${escapeXml(line)}</text>`
  )).join("");
}

export async function renderTicketPng(details: TicketImageDetails): Promise<Buffer> {
  const beneficiaryLines = wrapText(details.beneficiaryName, 28);
  const buyerLines = wrapText(details.buyerName, 28);
  const beneficiaryLabelY = 600;
  const beneficiaryNameY = beneficiaryLabelY + 72;
  const buyerLabelY = beneficiaryNameY + beneficiaryLines.length * 56 + 64;
  const buyerNameY = buyerLabelY + 72;
  const phoneLabelY = buyerNameY + buyerLines.length * 56 + 64;
  const phoneY = phoneLabelY + 72;
  const dateLabelY = phoneY + 122;
  const dateY = dateLabelY + 72;
  const qrLabelY = dateY + 150;
  const height = qrLabelY + 32 + 444 + 170;

  const qr = await QRCode.toBuffer(details.qrToken, {
    type: "png",
    errorCorrectionLevel: "H",
    margin: 2,
    width: 420,
    color: { dark: "#06152D", light: "#FFFFFF" },
  });
  const qrData = `data:image/png;base64,${qr.toString("base64")}`;
  const purchaseDate = new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Africa/Dakar",
  }).format(details.purchaseDate);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="${height}" viewBox="0 0 1080 ${height}">
    <defs>
      <linearGradient id="background" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#0B2346"/>
        <stop offset="1" stop-color="#041126"/>
      </linearGradient>
      <linearGradient id="gold" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#B78C3C"/>
        <stop offset="0.5" stop-color="#F0D384"/>
        <stop offset="1" stop-color="#B78C3C"/>
      </linearGradient>
    </defs>
    <rect width="1080" height="${height}" rx="56" fill="url(#background)"/>
    <rect x="28" y="28" width="1024" height="${height - 56}" rx="42" fill="none" stroke="#D9B45B" stroke-opacity=".6" stroke-width="3"/>
    <rect x="76" y="76" width="928" height="10" rx="5" fill="url(#gold)"/>
    <circle cx="540" cy="174" r="52" fill="#D9B45B" fill-opacity=".09" stroke="#D9B45B" stroke-opacity=".35" stroke-width="2"/>
    <path d="M540 133l10 27 28 1-22 17 8 27-24-16-24 16 8-27-22-17 28-1z" fill="#F0D384"/>
    <text x="540" y="285" text-anchor="middle" fill="#F0D384" font-family="Georgia, serif" font-size="58" font-weight="700">Noël des jeunes | Sibassor</text>
    <text x="540" y="350" text-anchor="middle" fill="#AEBBD0" font-family="Arial, sans-serif" font-size="27" letter-spacing="7">BILLET D'ENTRÉE</text>
    <rect x="90" y="390" width="900" height="132" rx="24" fill="#FFFFFF" fill-opacity=".045" stroke="#D9B45B" stroke-opacity=".35" stroke-width="2"/>
    <text x="540" y="440" text-anchor="middle" fill="#AEBBD0" font-family="Arial, sans-serif" font-size="25" letter-spacing="4">NUMÉRO DE BILLET</text>
    <text x="540" y="494" text-anchor="middle" fill="#F0D384" font-family="Arial, sans-serif" font-size="48" font-weight="700" letter-spacing="3">${escapeXml(details.ticketNumber)}</text>
    <text x="100" y="${beneficiaryLabelY}" fill="#D9B45B" font-family="Arial, sans-serif" font-size="26" font-weight="700" letter-spacing="4">BÉNÉFICIAIRE</text>
    ${textLines(beneficiaryLines, 100, beneficiaryNameY, "#FFFFFF")}
    <text x="100" y="${buyerLabelY}" fill="#D9B45B" font-family="Arial, sans-serif" font-size="26" font-weight="700" letter-spacing="4">CLIENT</text>
    ${textLines(buyerLines, 100, buyerNameY, "#FFFFFF")}
    <text x="100" y="${phoneLabelY}" fill="#D9B45B" font-family="Arial, sans-serif" font-size="26" font-weight="700" letter-spacing="4">TÉLÉPHONE DU CLIENT</text>
    <text x="100" y="${phoneY}" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="46" font-weight="600">${escapeXml(details.buyerPhone)}</text>
    <text x="100" y="${dateLabelY}" fill="#D9B45B" font-family="Arial, sans-serif" font-size="26" font-weight="700" letter-spacing="4">DATE D'ACHAT</text>
    <text x="100" y="${dateY}" fill="#FFFFFF" font-family="Arial, sans-serif" font-size="46" font-weight="600">${purchaseDate}</text>
    <rect x="318" y="${qrLabelY + 32}" width="444" height="444" rx="28" fill="#FFFFFF"/>
    <image href="${qrData}" x="330" y="${qrLabelY + 44}" width="420" height="420"/>
    <text x="540" y="${height - 92}" text-anchor="middle" fill="#D9B45B" font-family="Arial, sans-serif" font-size="23" letter-spacing="4">PRÉSENTEZ CE QR CODE À L'ENTRÉE</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
