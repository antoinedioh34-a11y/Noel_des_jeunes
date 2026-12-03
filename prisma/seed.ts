import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  await prisma.ticketType.upsert({
    where: { name: "Prévente" },
    update: {},
    create: { name: "Prévente", price: 1000, capacity: null, active: true },
  });
  await prisma.ticketType.upsert({
    where: { name: "Entrée" },
    update: {},
    create: { name: "Entrée", price: 1500, capacity: null, active: true },
  });
  await prisma.eventSettings.upsert({
    where: { id: "event" },
    update: {},
    create: {
      id: "event",
      title: "Noël des jeunes",
      eventDate: new Date("2026-12-26T20:00:00.000Z"),
      location: "Paroisse Saint Joseph Ouvrier de Sibassor",
      description: "Une soirée de joie, de partage, de fraternité et de célébration de Noël.",
    },
  });
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exitCode = 1;
  });
