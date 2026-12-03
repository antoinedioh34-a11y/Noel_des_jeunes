import { createHmac, timingSafeEqual } from "node:crypto";

const WAVE_API = "https://api.wave.com";
export const WAVE_MERCHANT_PAYMENT_URL = "https://pay.wave.com/m/M_sn_0q2Zk8HncpAV/c/sn/?amount=1000";

export type WaveSession = {
  id: string;
  amount: string;
  currency: string;
  client_reference?: string | null;
  checkout_status: "open" | "complete" | "expired";
  payment_status: "processing" | "cancelled" | "succeeded";
  transaction_id?: string | null;
  wave_launch_url: string;
};

function signatureHeader(body: string): string | undefined {
  const secret = process.env.WAVE_REQUEST_SIGNING_SECRET;
  if (!secret) return undefined;
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const signature = createHmac("sha256", secret).update(timestamp + body).digest("hex");
  return `t=${timestamp},v1=${signature}`;
}

export async function waveRequest<T>(
  path: string,
  options: { method?: "GET" | "POST"; body?: unknown } = {},
): Promise<T> {
  const apiKey = process.env.WAVE_API_KEY;
  if (!apiKey) throw new Error("Le paiement Wave n’est pas encore configuré.");

  const body = options.body === undefined ? "" : JSON.stringify(options.body);
  const headers: Record<string, string> = { Authorization: `Bearer ${apiKey}` };
  if (body) headers["Content-Type"] = "application/json";
  const signature = signatureHeader(body);
  if (signature) headers["Wave-Signature"] = signature;

  const response = await fetch(`${WAVE_API}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: body || undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) {
    const detail = await response.text();
    console.error("Wave API request failed", response.status, detail);
    throw new Error("Wave n’a pas pu traiter la demande de paiement.");
  }
  return (await response.json()) as T;
}

export function verifyWaveWebhookSignature(rawBody: string, header: string | null): boolean {
  const secret = process.env.WAVE_WEBHOOK_SECRET;
  if (!secret || !header) return false;
  const match = /^t=(\d+),v1=([a-f0-9]+)$/i.exec(header);
  if (!match) return false;
  const timestamp = Number(match[1]);
  const now = Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(timestamp) || timestamp < now - 300 || timestamp > now + 30) return false;
  const expected = createHmac("sha256", secret).update(match[1] + rawBody).digest();
  const actual = Buffer.from(match[2], "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
