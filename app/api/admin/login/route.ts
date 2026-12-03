import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createAdminSession, safeEqual } from "@/lib/security";
import { rateLimit, requestAddress } from "@/lib/rate-limit";

export const runtime = "nodejs";
const schema = z.object({
  email: z.union([z.string().email().max(150), z.literal("")]).optional(),
  password: z.string().min(1).max(200),
});

export async function POST(request: Request) {
  if (!rateLimit(`admin-login:${requestAddress(request)}`, 6, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Trop de tentatives. Réessayez plus tard." }, { status: 429 });
  }
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Identifiant ou mot de passe invalide." }, { status: 400 });
  try {
    const email = parsed.data.email?.toLowerCase();
    const adminPassword = process.env.ADMIN_PASSWORD;
    if (!email && adminPassword && adminPassword.length < 12) {
      console.error("ADMIN_PASSWORD must contain at least 12 characters");
      return NextResponse.json({ error: "Connexion momentanément indisponible." }, { status: 503 });
    }
    if (!email && adminPassword && safeEqual(parsed.data.password, adminPassword)) {
      const admin = await prisma.admin.findFirst({
        where: { role: "ADMIN" },
        orderBy: { createdAt: "asc" },
      });
      if (!admin) {
        console.error("ADMIN_PASSWORD is configured but no ADMIN account exists");
        return NextResponse.json({ error: "Connexion momentanément indisponible." }, { status: 503 });
      }
      await createAdminSession(admin.id, admin.role);
      return NextResponse.json({ role: admin.role });
    }

    if (!email) return NextResponse.json({ error: "Identifiant ou mot de passe invalide." }, { status: 401 });
    const admin = await prisma.admin.findUnique({ where: { email } });
    if (!admin || !(await bcrypt.compare(parsed.data.password, admin.passwordHash))) {
      return NextResponse.json({ error: "Identifiant ou mot de passe invalide." }, { status: 401 });
    }
    await createAdminSession(admin.id, admin.role);
    return NextResponse.json({ role: admin.role });
  } catch (error) {
    console.error("Admin login failed", error);
    return NextResponse.json({ error: "Connexion momentanément indisponible." }, { status: 503 });
  }
}
