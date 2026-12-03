import bcrypt from "bcryptjs";
import { PrismaClient, Role } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const [email, password, name = "Administrateur"] = process.argv.slice(2);
  if (!email || !password || password.length < 12) {
    throw new Error("Usage: npm run admin:create -- email mot-de-passe-de-12-caracteres [nom]");
  }
  await prisma.admin.upsert({
    where: { email: email.toLowerCase() },
    update: { passwordHash: await bcrypt.hash(password, 12), name, role: Role.ADMIN },
    create: {
      email: email.toLowerCase(),
      passwordHash: await bcrypt.hash(password, 12),
      name,
      role: Role.ADMIN,
    },
  });
  console.log(`Compte administrateur créé : ${email.toLowerCase()}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error: unknown) => {
    console.error(error);
    await prisma.$disconnect();
    process.exitCode = 1;
  });
