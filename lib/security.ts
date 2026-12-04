import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const ADMIN_COOKIE = "ndj_admin";

function authKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET doit contenir au moins 32 caractères.");
  }
  return new TextEncoder().encode(secret);
}

function ticketSigningKey(): string {
  const secret = process.env.TICKET_SIGNING_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("TICKET_SIGNING_SECRET doit contenir au moins 32 caractères.");
  }
  return secret;
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

export function newSecret(): string {
  return randomBytes(32).toString("base64url");
}

export function legacyTicketQrToken(ticketId: string): string {
  return createHmac("sha256", authKey()).update(`ticket:${ticketId}`).digest("base64url");
}

export function signedTicketQrToken(ticketNumber: string): string {
  const signature = createHmac("sha256", ticketSigningKey()).update(`ticket:${ticketNumber}`).digest("base64url");
  return `NDJ1:${ticketNumber}:${signature}`;
}

export function ticketNumberFromSignedQrToken(value: string): string | null {
  const match = /^NDJ1:(NDJ-(?:\d{6,}|\d{4}-\d{6,})):([A-Za-z0-9_-]{43})$/.exec(value);
  if (!match) return null;
  const expected = createHmac("sha256", ticketSigningKey()).update(`ticket:${match[1]}`).digest();
  const actual = Buffer.from(match[2], "base64url");
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? match[1] : null;
}

export function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function createOrderDownloadToken(orderId: string): Promise<string> {
  return new SignJWT({ scope: "ticket-download" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(orderId)
    .setIssuedAt()
    .setExpirationTime("10m")
    .sign(authKey());
}

export async function isOrderDownloadToken(token: string, orderId: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, authKey());
    return payload.sub === orderId && payload.scope === "ticket-download";
  } catch {
    return false;
  }
}

export async function createTicketImageToken(orderId: string, ticketId: string): Promise<string> {
  return new SignJWT({ scope: "ticket-image", ticketId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(orderId)
    .setIssuedAt()
    .setExpirationTime("1d")
    .sign(authKey());
}

export async function isTicketImageToken(token: string, orderId: string, ticketId: string): Promise<boolean> {
  try {
    const { payload } = await jwtVerify(token, authKey());
    return payload.sub === orderId && payload.scope === "ticket-image" && payload.ticketId === ticketId;
  } catch {
    return false;
  }
}

export async function createAdminSession(adminId: string, role: string): Promise<void> {
  const token = await new SignJWT({ role })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(adminId)
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(authKey());
  const cookieStore = await cookies();
  cookieStore.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 8 * 60 * 60,
  });
}

export async function getAdminSession(): Promise<{ id: string; role: string } | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, authKey());
    if (!payload.sub || typeof payload.role !== "string") return null;
    return { id: payload.sub, role: payload.role };
  } catch {
    return null;
  }
}

export async function clearAdminSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ADMIN_COOKIE);
}
