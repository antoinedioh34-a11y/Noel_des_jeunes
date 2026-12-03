import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { confirmOrderFromWave } from "@/lib/payments";
import { verifyWaveWebhookSignature, WaveSession, waveRequest } from "@/lib/wave";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const rawBody = await request.text();
  if (!verifyWaveWebhookSignature(rawBody, request.headers.get("wave-signature"))) {
    return NextResponse.json({ error: "Signature invalide." }, { status: 401 });
  }
  try {
    const payload = JSON.parse(rawBody) as Record<string, unknown>;
    const data = (payload.data && typeof payload.data === "object" ? payload.data : payload) as Record<string, unknown>;
    const sessionId = [data.id, data.checkout_session_id, data.session_id].find((item) => typeof item === "string");
    const reference = [data.client_reference, payload.client_reference].find((item) => typeof item === "string");
    const order = typeof sessionId === "string"
      ? await prisma.order.findFirst({ where: { waveSessionId: sessionId } })
      : typeof reference === "string"
        ? await prisma.order.findUnique({ where: { reference } })
        : null;
    if (!order?.waveSessionId) return NextResponse.json({ received: true });

    const session = await waveRequest<WaveSession>(`/v1/checkout/sessions/${encodeURIComponent(order.waveSessionId)}`);
    await confirmOrderFromWave(session);
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Wave webhook processing failed", error);
    return NextResponse.json({ error: "Notification reçue mais non traitée." }, { status: 500 });
  }
}
