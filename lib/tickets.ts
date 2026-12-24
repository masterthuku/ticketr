import "server-only";
import { createHash, createHmac } from "node:crypto";
import { Prisma } from "./generated/prisma/client";


function sign(value: string) {
  const secret = process.env.QR_SECRET;
  if (!secret || secret.length < 32) throw new Error("QR_SECRET is missing or too short");
  return createHmac("sha256", secret).update(value).digest("hex");
}

/** The token is rebuilt when needed. Only its hash is stored. */
export const qrToken = (code: string) => sign(`qr:${code}`);
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Safe to run twice: codes are fixed per order item, so duplicates are skipped. */
export async function issueTickets(tx: Prisma.TransactionClient, orderId: string) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  if (order.status !== "PAID") return;

  const data = order.items.flatMap((item) =>
    Array.from({ length: item.quantity }, (_, n) => {
      const code = `TKR-${sign(`code:${item.id}:${n}`).slice(0, 16).toUpperCase()}`;
      return {
        code,
        qrTokenHash: hashToken(qrToken(code)),
        orderItemId: item.id,
        userId: order.userId,
        eventId: order.eventId,
        ticketTypeId: item.ticketTypeId,
      };
    }),
  );
  await tx.ticket.createMany({ data, skipDuplicates: true });
}