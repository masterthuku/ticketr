import "server-only";
import { randomUUID } from "node:crypto";
import { getDb } from "@/lib/db";
import { toCents } from "@/lib/money";
import {
  createRefund,
  findRefunds,
  PaystackError,
  verify,
} from "@/lib/paystack";
import { Prisma } from "./generated/prisma/client";

export class RefundError extends Error {}
const cents = (v: { toString(): string } | null) =>
  toCents(v?.toString() ?? "0");
const lock = (tx: Prisma.TransactionClient, orderId: string) =>
  tx.$executeRaw`SELECT 1 FROM "Order" WHERE id = ${orderId} FOR UPDATE`;
const log = (
  tx: Prisma.TransactionClient,
  action: string,
  entityId: string,
  actorId?: string,
) =>
  tx.auditLog.create({ data: { action, entity: "Refund", entityId, actorId } });

export async function requestRefund(
  userId: string,
  orderId: string,
  ticketIds: string[],
  reason: string,
) {
  await getDb().$transaction(async (tx) => {
    await lock(tx, orderId);
    const order = await tx.order.findFirst({
      where: {
        id: orderId,
        userId,
        status: { in: ["PAID", "PARTIALLY_REFUNDED"] },
      },
      include: {
        event: true,
        payments: { where: { status: "SUCCESS" }, include: { refunds: true } },
        items: { include: { tickets: true } },
      },
    });
    const payment = order?.payments[0];
    if (!order || !payment)
      throw new RefundError("This order can’t be refunded");

    const cancelled = order.event.status === "CANCELLED";
    if (
      !cancelled &&
      !(order.event.refundDeadline && order.event.refundDeadline > new Date())
    )
      throw new RefundError("The refund policy doesn’t allow a refund now");

    const open = payment.refunds.filter(
      (r) => r.status !== "FAILED" && r.status !== "REJECTED",
    );
    const taken = new Set(open.flatMap((r) => r.ticketIds));
    const free = order.items.flatMap((i) =>
      i.tickets
        .filter((t) => t.status === "VALID" && !taken.has(t.id))
        .map((t) => ({ id: t.id, price: cents(i.unitPrice) })),
    );
    const chosen = free.filter((t) => ticketIds.includes(t.id));
    if (!chosen.length || chosen.length !== ticketIds.length)
      throw new RefundError(
        "Choose tickets that are unused and not already requested",
      );

    const left =
      cents(payment.amount) - open.reduce((n, r) => n + cents(r.amount), 0);
    const subtotal = cents(order.subtotal);
    const value = chosen.reduce((n, t) => n + t.price, 0);
    const net = Math.round(
      (value * (subtotal - cents(order.discount))) / subtotal,
    );
    const amount =
      cancelled && chosen.length === free.length ? left : Math.min(net, left);
    if (amount <= 0) throw new RefundError("Nothing is left to refund");

    const refund = await tx.refund.create({
      data: {
        paymentId: payment.id,
        requestedById: userId,
        reason,
        ticketIds,
        amount: (amount / 100).toFixed(2),
        providerReference: `RF-${randomUUID()}`,
      },
    });
    await log(tx, "REFUND_REQUESTED", refund.id, userId);
  });
}

const load = (id: string) =>
  getDb().refund.findUniqueOrThrow({
    where: { id },
    include: { payment: true },
  });

async function settle(id: string, success: boolean) {
  const { payment } = await load(id);
  await getDb().$transaction(async (tx) => {
    await lock(tx, payment.orderId);
    const claimed = await tx.refund.updateMany({
      where: { id, status: "PROCESSING" },
      data: { status: success ? "COMPLETED" : "FAILED" },
    });
    if (!claimed.count) return;
    const refund = await tx.refund.findUniqueOrThrow({ where: { id } });
    const where = {
      id: { in: refund.ticketIds },
      status: "CANCELLED" as const,
    };

    if (success) {
      const tickets = await tx.ticket.findMany({ where });
      for (const t of tickets)
        await tx.ticketType.update({
          where: { id: t.ticketTypeId },
          data: { sold: { decrement: 1 } },
        });
      await tx.ticket.updateMany({ where, data: { status: "REFUNDED" } });
      const done = await tx.refund.aggregate({
        where: { paymentId: payment.id, status: "COMPLETED" },
        _sum: { amount: true },
      });
      // Oversold orders were never fulfilled, so they also end as refunded.
      await tx.order.update({
        where: { id: payment.orderId },
        data: {
          status:
            cents(done._sum.amount) >= cents(payment.amount)
              ? "REFUNDED"
              : "PARTIALLY_REFUNDED",
        },
      });
    } else {
      await tx.ticket.updateMany({ where, data: { status: "VALID" } });
    }
    await log(tx, success ? "REFUND_COMPLETED" : "REFUND_FAILED", id);
  });
}

/** Asks Paystack for the real status. Webhook contents are never trusted for this. */
export async function syncRefund(id: string) {
  const refund = await load(id);
  if (refund.status !== "PROCESSING") return;
  const found = (await findRefunds(refund.providerReference!)).find(
    (r) => r.reference === refund.providerReference,
  );
  if (found?.status === "processed") await settle(id, true);
  else if (found?.status === "failed") await settle(id, false);
  else if (!found) await send(id); // Same reference, so Paystack won't pay twice.
}

async function send(id: string) {
  const refund = await load(id);
  try {
    await createRefund({
      transaction: refund.payment.reference,
      amount: cents(refund.amount),
      reference: refund.providerReference!,
    });
  } catch (e) {
    // Only a clear rejection is a failure. Timeouts stay PROCESSING until synced.
    if (
      e instanceof PaystackError &&
      e.status >= 400 &&
      e.status < 500 &&
      e.status !== 409 &&
      e.status !== 429
    )
      await settle(id, false);
    throw e;
  }
}

export async function approveRefund(id: string, adminId: string) {
  const refund = await load(id);
  const check = await verify(refund.payment.reference);
  if (
    refund.payment.status !== "SUCCESS" ||
    check.amount !== cents(refund.payment.amount)
  )
    throw new RefundError("The original payment could not be verified");

  await getDb().$transaction(async (tx) => {
    await lock(tx, refund.payment.orderId);
    const claimed = await tx.refund.updateMany({
      where: { id, status: "REQUESTED" },
      data: { status: "PROCESSING", reviewedById: adminId },
    });
    if (!claimed.count) throw new RefundError("Already reviewed");
    // Block entry while the money is on its way back.
    const held = await tx.ticket.updateMany({
      where: { id: { in: refund.ticketIds }, status: "VALID" },
      data: { status: "CANCELLED" },
    });
    if (held.count !== refund.ticketIds.length)
      throw new RefundError(
        "A ticket was used or changed. Reject this request.",
      );
    await log(tx, "REFUND_APPROVED", id, adminId);
  });
  await send(id);
}
