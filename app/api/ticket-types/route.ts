import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET() {
  try {
    const ticketTypes = await prisma.ticketType.findMany({
      where: { active: true },
      select: { id: true, name: true, price: true },
      orderBy: { price: "asc" },
    });
    return NextResponse.json({ ticketTypes }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Could not load ticket categories", error);
    return NextResponse.json({ error: "Les tarifs sont momentanément indisponibles." }, { status: 503 });
  }
}
