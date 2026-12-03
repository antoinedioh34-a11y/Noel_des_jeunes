import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/security";

export const runtime = "nodejs";
const schema = z.object({
  ticketTypes: z.array(z.object({ id: z.string().min(1), name: z.string().trim().min(1).max(50), price: z.number().int().positive().max(1000000), active: z.boolean() })).max(20).optional(),
  event: z.object({
    title: z.string().trim().min(1).max(100),
    description: z.string().trim().max(1000),
    location: z.string().trim().min(1).max(200),
    eventDate: z.string().datetime(),
    contactPhone: z.string().trim().max(30),
    maxTickets: z.number().int().positive().nullable(),
  }).optional(),
});

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session || !["ADMIN", "ORGANIZER"].includes(session.role)) {
    return NextResponse.json({ error: "Vous n’avez pas la permission de modifier les paramètres." }, { status: 403 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Paramètres invalides." }, { status: 400 });
  try {
    await prisma.$transaction(async (tx) => {
      for (const type of parsed.data.ticketTypes ?? []) {
        await tx.ticketType.update({ where: { id: type.id }, data: { name: type.name, price: type.price, active: type.active } });
      }
      if (parsed.data.event) {
        const event = parsed.data.event;
        await tx.eventSettings.upsert({
          where: { id: "event" },
          create: { id: "event", ...event, eventDate: new Date(event.eventDate) },
          update: { ...event, eventDate: new Date(event.eventDate) },
        });
      }
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Admin settings update failed", error);
    return NextResponse.json({ error: "Impossible d’enregistrer ces paramètres." }, { status: 500 });
  }
}
