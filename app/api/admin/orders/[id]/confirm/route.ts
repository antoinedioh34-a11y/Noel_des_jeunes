import { NextResponse } from "next/server";
import { confirmOrderManually } from "@/lib/payments";
import { getAdminSession } from "@/lib/security";
import { rateLimit, requestAddress } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session || !["ADMIN", "ORGANIZER"].includes(session.role)) {
    return NextResponse.json({ error: "Accès refusé." }, { status: 403 });
  }
  if (!rateLimit(`admin-confirm:${session.id}:${requestAddress(request)}`, 30, 60 * 1000)) {
    return NextResponse.json({ error: "Trop de validations. Réessayez dans une minute." }, { status: 429 });
  }

  const { id } = await context.params;
  if (!id || id.length > 40) return NextResponse.json({ error: "Commande invalide." }, { status: 400 });

  try {
    const result = await confirmOrderManually(id);
    if (result === "not_found") return NextResponse.json({ error: "Commande introuvable." }, { status: 404 });
    if (result === "not_pending") return NextResponse.json({ error: "Cette commande n’est plus en attente de paiement." }, { status: 409 });
    return NextResponse.json({ status: "PAID", alreadyConfirmed: result === "already_paid" });
  } catch (error) {
    console.error("Manual payment confirmation failed", { orderId: id, error });
    return NextResponse.json({ error: "La validation du paiement est momentanément indisponible." }, { status: 503 });
  }
}
