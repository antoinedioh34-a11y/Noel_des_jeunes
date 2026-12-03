import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAdminSession } from "@/lib/security";

export const runtime = "nodejs";
const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(150),
  password: z.string().min(12).max(200),
  role: z.enum(["ADMIN", "ORGANIZER", "CHECK_IN"]),
});

export async function GET() {
  const session = await getAdminSession();
  if (!session || session.role !== "ADMIN") return NextResponse.json({ error: "Permission administrateur requise." }, { status: 403 });
  const admins = await prisma.admin.findMany({ select: { id: true, name: true, email: true, role: true, createdAt: true }, orderBy: { createdAt: "asc" } });
  return NextResponse.json({ admins });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session || session.role !== "ADMIN") return NextResponse.json({ error: "Permission administrateur requise." }, { status: 403 });
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Données invalides." }, { status: 400 });
  try {
    const admin = await prisma.admin.create({
      data: {
        ...parsed.data,
        email: parsed.data.email.toLowerCase(),
        passwordHash: await bcrypt.hash(parsed.data.password, 12),
        role: parsed.data.role as Role,
      },
      select: { id: true, name: true, email: true, role: true },
    });
    return NextResponse.json({ admin }, { status: 201 });
  } catch (error) {
    console.error("Admin user creation failed", error);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Cette adresse e-mail est déjà utilisée." }, { status: 409 });
    }
    return NextResponse.json({ error: "Impossible de créer ce compte organisateur." }, { status: 500 });
  }
}
