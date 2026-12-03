import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const event = await prisma.eventSettings.findUnique({ where: { id: "event" } });
    if (!event) return NextResponse.json({ error: "Les informations de l’événement ne sont pas configurées." }, { status: 503 });
    return NextResponse.json({
      title: event.title,
      description: event.description,
      eventDate: event.eventDate.toISOString(),
      location: event.location,
      contactPhone: event.contactPhone,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Could not load event information", error);
    return NextResponse.json({ error: "Les informations de l’événement sont momentanément indisponibles." }, { status: 503 });
  }
}
