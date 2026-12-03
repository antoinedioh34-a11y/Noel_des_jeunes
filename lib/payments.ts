import { randomUUID } from "node:crypto";
import { PaymentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { sha256, signedTicketQrToken } from "@/lib/security";
import { WaveSession, waveRequest } from "@/lib/wave";

type Recipient = {
  firstName: string;
  lastName: string;
  phone: string;
  ticketTypeId: string;
  price: number;
};

type OrderToFinalize = {
  id: string;
  status: PaymentStatus;
  totalAmount: number;
  recipientsJson: string;
};
type FinalizationResult = "confirmed" | "already_paid" | "not_pending";

async function finalizeOrder(
  tx: Prisma.TransactionClient,
  order: OrderToFinalize,
  provider: string,
  transactionId: string | null,
): Promise<FinalizationResult> {
  if (order.status === PaymentStatus.PAID) return "already_paid";
  if (order.status !== PaymentStatus.PENDING) return "not_pending";

  const updated = await tx.order.updateMany({
    where: { id: order.id, status: PaymentStatus.PENDING },
    data: { status: PaymentStatus.PAID },
  });
  if (updated.count === 0) {
    const current = await tx.order.findUnique({ where: { id: order.id }, select: { status: true } });
    return current?.status === PaymentStatus.PAID ? "already_paid" : "not_pending";
  }

  await tx.payment.upsert({
    where: { orderId: order.id },
    create: {
      orderId: order.id,
      provider,
      transactionId,
      amount: order.totalAmount,
      status: PaymentStatus.PAID,
      paidAt: new Date(),
    },
    update: { provider, transactionId, status: PaymentStatus.PAID, paidAt: new Date() },
  });

  const recipients = JSON.parse(order.recipientsJson) as Recipient[];
  const event = await tx.eventSettings.findUnique({ where: { id: "event" } });
  const year = event?.eventDate.getUTCFullYear() ?? new Date().getUTCFullYear();
  for (const recipient of recipients) {
    const counter = await tx.counter.upsert({
      where: { id: "ticket-number" },
      create: { id: "ticket-number", value: 1 },
      update: { value: { increment: 1 } },
    });
    const ticketId = randomUUID();
    const number = `NDJ-${year}-${String(counter.value).padStart(6, "0")}`;
    const qrToken = signedTicketQrToken(number);
    await tx.ticket.create({
      data: {
        id: ticketId,
        number,
        firstName: recipient.firstName,
        lastName: recipient.lastName,
        phone: recipient.phone,
        price: recipient.price,
        qrTokenHash: sha256(qrToken),
        orderId: order.id,
        ticketTypeId: recipient.ticketTypeId,
      },
    });
  }
  return "confirmed";
}

export async function confirmOrderFromWave(session: WaveSession): Promise<boolean> {
  if (session.payment_status !== "succeeded" || session.checkout_status !== "complete") return false;
  const order = await prisma.order.findFirst({ where: { waveSessionId: session.id } });
  if (!order) return false;
  if (
    session.client_reference !== order.reference ||
    session.currency !== "XOF" ||
    Number(session.amount) !== order.totalAmount
  ) {
    console.error("Wave payment details do not match order", order.reference);
    return false;
  }

  const result = await prisma.$transaction(async (tx) => {
    const current = await tx.order.findUniqueOrThrow({ where: { id: order.id } });
    return finalizeOrder(tx, current, "WAVE", session.transaction_id ?? `wave-${session.id}`);
  });
  return result !== "not_pending";
}

export async function confirmOrderManually(orderId: string): Promise<"confirmed" | "already_paid" | "not_pending" | "not_found"> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      select: { id: true, status: true, totalAmount: true, recipientsJson: true },
    });
    if (!order) return "not_found";
    return finalizeOrder(tx, order, "WAVE_MANUAL", null);
  });
}

export async function refreshOrderPayment(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order?.waveSessionId || order.status !== PaymentStatus.PENDING) return;
  const session = await waveRequest<WaveSession>(`/v1/checkout/sessions/${encodeURIComponent(order.waveSessionId)}`);
  if (session.payment_status === "succeeded") {
    await confirmOrderFromWave(session);
  } else if (session.checkout_status === "expired" || session.payment_status === "cancelled") {
    await prisma.order.updateMany({
      where: { id: order.id, status: PaymentStatus.PENDING },
      data: { status: PaymentStatus.CANCELLED },
    });
    await prisma.payment.updateMany({
      where: { orderId: order.id, status: PaymentStatus.PENDING },
      data: { status: PaymentStatus.CANCELLED },
    });
  }
}
