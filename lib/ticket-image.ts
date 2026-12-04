import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

type TicketImageDetails = {
  ticketNumber: string;
  beneficiaryName: string;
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

function textLines(lines: string[], x: number, y: number): string {
  return lines.map((line, index) => (
    `<text x="${x}" y="${y + index * 62}" fill="#FFFFFF" font-family="TicketNoto" font-size="54" font-weight="700">${escapeXml(line)}</text>`
  )).join("");
}

export async function renderTicketPng(details: TicketImageDetails): Promise<Buffer> {
  const nameLines = wrapText(details.beneficiaryName, 28);
  const panelTop = 1830;
  const nameLabelY = panelTop + 82;
  const nameY = nameLabelY + 76;
  const numberLabelY = nameY + nameLines.length * 62 + 48;
  const numberY = numberLabelY + 74;
  const panelBottom = numberY + 50;
  const height = panelBottom + 44;
  const [poster, font] = await Promise.all([
    readFile(join(process.cwd(), "public", "image", "WhatsApp Image 2026-12-02 at 21.22.29.jpeg")),
    readFile(join(process.cwd(), "node_modules", "next", "dist", "compiled", "@vercel", "og", "noto-sans-v27-latin-regular.ttf")),
  ]);
  const posterData = `data:image/jpeg;base64,${poster.toString("base64")}`;
  const fontData = `data:font/ttf;base64,${font.toString("base64")}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="${height}" viewBox="0 0 1080 ${height}">
    <style>
      @font-face {
        font-family: "TicketNoto";
        src: url("${fontData}") format("truetype");
        font-weight: 400;
        font-style: normal;
      }
    </style>
    <rect width="1080" height="${height}" fill="#06152D"/>
    <image href="${posterData}" x="0" y="0" width="1080" height="1920" preserveAspectRatio="xMidYMid slice"/>
    <rect x="24" y="24" width="1032" height="${height - 48}" rx="40" fill="none" stroke="#D9B45B" stroke-opacity=".8" stroke-width="4"/>
    <rect x="42" y="${panelTop}" width="996" height="${panelBottom - panelTop}" rx="36" fill="#06152D" fill-opacity=".98" stroke="#D9B45B" stroke-width="4"/>
    <rect x="82" y="${panelTop + 24}" width="916" height="8" rx="4" fill="#D9B45B"/>
    <text x="92" y="${nameLabelY}" fill="#D9B45B" font-family="TicketNoto" font-size="28" font-weight="700" letter-spacing="4">BÉNÉFICIAIRE</text>
    ${textLines(nameLines, 92, nameY)}
    <text x="92" y="${numberLabelY}" fill="#D9B45B" font-family="TicketNoto" font-size="28" font-weight="700" letter-spacing="4">NUMÉRO DU BILLET</text>
    <text x="92" y="${numberY}" fill="#F0D384" font-family="TicketNoto" font-size="58" font-weight="700" letter-spacing="2">${escapeXml(details.ticketNumber)}</text>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
