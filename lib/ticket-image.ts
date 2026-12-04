import { ImageResponse } from "next/og";
import { createElement as element } from "react";

type TicketImageDetails = {
  ticketNumber: string;
  beneficiaryName: string;
  phone: string;
  purchasedAt: Date;
};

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

export async function loadTicketPoster(requestUrl: string): Promise<Buffer> {
  const publicBase = process.env.APP_URL
    ? new URL(process.env.APP_URL)
    : process.env.VERCEL_URL
      ? new URL(`https://${process.env.VERCEL_URL}`)
      : new URL(requestUrl);
  const response = await fetch(new URL("/image/ticket-poster.jpeg", publicBase), { cache: "force-cache" });
  if (!response.ok) throw new Error(`Ticket poster request failed with status ${response.status}.`);
  return Buffer.from(await response.arrayBuffer());
}

export async function renderTicketPng(details: TicketImageDetails, poster: Buffer): Promise<Buffer> {
  const nameLines = wrapText(details.beneficiaryName, 28);
  const panelTop = 1830;
  const nameLabelTop = panelTop + 54;
  const nameTop = nameLabelTop + 56;
  const numberLabelTop = nameTop + nameLines.length * 62 + 20;
  const numberTop = numberLabelTop + 50;
  const phoneLabelTop = numberTop + 62;
  const phoneTop = phoneLabelTop + 42;
  const purchaseDateLabelTop = phoneTop + 52;
  const purchaseDateTop = purchaseDateLabelTop + 42;
  const panelBottom = purchaseDateTop + 54;
  const height = panelBottom + 44;
  const posterData = `data:image/jpeg;base64,${poster.toString("base64")}`;
  const labelStyle = {
    position: "absolute",
    left: 92,
    color: "#D9B45B",
    fontSize: 26,
    fontWeight: 700,
    letterSpacing: 4,
  } as const;
  const valueStyle = {
    position: "absolute",
    left: 92,
    color: "#FFFFFF",
    fontSize: 46,
    fontWeight: 700,
    lineHeight: "62px",
  } as const;
  const children = [
    element("img", {
      key: "poster",
      src: posterData,
      width: 1080,
      height: 1920,
      style: { position: "absolute", top: 0, left: 0, width: 1080, height: 1920, objectFit: "cover" },
    }),
    element("div", {
      key: "frame",
      style: { position: "absolute", inset: 24, border: "4px solid rgba(217,180,91,.8)", borderRadius: 40 },
    }),
    element("div", {
      key: "panel",
      style: {
        position: "absolute",
        top: panelTop,
        left: 42,
        width: 996,
        height: panelBottom - panelTop,
        border: "4px solid #D9B45B",
        borderRadius: 36,
        backgroundColor: "#06152D",
      },
    }),
    element("div", {
      key: "stripe",
      style: { position: "absolute", top: panelTop + 24, left: 82, width: 916, height: 8, borderRadius: 4, backgroundColor: "#D9B45B" },
    }),
    element("div", { key: "name-label", style: { ...labelStyle, top: nameLabelTop } }, "BÉNÉFICIAIRE"),
    ...nameLines.map((line, index) => element("div", {
      key: `name-${index}`,
      style: { ...valueStyle, top: nameTop + index * 62 },
    }, line)),
    element("div", { key: "number-label", style: { ...labelStyle, top: numberLabelTop } }, "NUMÉRO DU BILLET"),
    element("div", {
      key: "number",
      style: { ...valueStyle, top: numberTop, color: "#F0D384", fontSize: 52, letterSpacing: 2 },
    }, details.ticketNumber),
    element("div", { key: "phone-label", style: { ...labelStyle, top: phoneLabelTop } }, "TÉLÉPHONE"),
    element("div", {
      key: "phone",
      style: { ...valueStyle, top: phoneTop, fontSize: 38 },
    }, details.phone),
    element("div", { key: "purchase-date-label", style: { ...labelStyle, top: purchaseDateLabelTop } }, "DATE D’ACHAT"),
    element("div", {
      key: "purchase-date",
      style: { ...valueStyle, top: purchaseDateTop, fontSize: 38 },
    }, details.purchasedAt.toLocaleDateString("fr-FR", { timeZone: "Africa/Dakar", day: "numeric", month: "long", year: "numeric" })),
  ];
  const image = new ImageResponse(
    element("div", {
      style: { position: "relative", display: "flex", width: 1080, height, overflow: "hidden", backgroundColor: "#06152D", fontFamily: "sans-serif" },
    }, ...children),
    { width: 1080, height },
  );
  return Buffer.from(await image.arrayBuffer());
}
