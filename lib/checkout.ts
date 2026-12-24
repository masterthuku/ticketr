import "server-only";

import { getDb } from "@/lib/db";
import { findEvents } from "@/lib/events";
import { toCents } from "@/lib/money";
import { verify } from "@/lib/paystack";
import { Prisma } from "./generated/prisma/client";
import { issueTickets } from "./tickets";

export class CheckoutError extends Error {}

/** Prices and limits always come from the database. Only quantities come from the customer. */
export async function quote(eventId: string, get: (key: string) => unknown) {
  const [event] = await findEvents({ id: eventId }, 1);
  const now = new Date();
  if (!event || now < event.salesOpenAt || now > event.salesCloseAt)
    throw new CheckoutError("Ticket sales are closed");

  const items = event.ticketTypes.flatMap((t) => {
    const quantity = Number(get(`q_${t.id}`) || 0);
    if (quantity === 0) return [];
    if (
      !Number.isInteger(quantity) ||
      quantity < 0 ||
      quantity > t.maxPerOrder ||
      (t.salesStartAt && now < t.salesStartAt) ||
      (t.salesEndAt && now > t.salesEndAt)
    )
      throw new CheckoutError(`Check your selection for ${t.name}`);
    return [
      { id: t.id, name: t.name, quantity, price: toCents(t.price.toString()) },
    ];
  });

  const count = items.reduce((n, i) => n + i.quantity, 0);
  if (!count) throw new CheckoutError("Choose at least one ticket");
  if (count > event.maxPerOrder)
    throw new CheckoutError(`Maximum ${event.maxPerOrder} tickets per order`);

  const subtotal = items.reduce((n, i) => n + i.price * i.quantity, 0);
  const code = String(get("code") ?? "")
    .trim()
    .toUpperCase();
  const promo = code
    ? await getDb().promoCode.findUnique({ where: { code } })
    : null;
  let discount = 0;
  if (code) {
    if (
      !promo?.active ||
      (promo.expiresAt && promo.expiresAt < now) ||
      (promo.eventId && promo.eventId !== eventId) ||
      (promo.usageLimit !== null && promo.used >= promo.usageLimit)
    )
      throw new CheckoutError("That promo code isn’t valid");
    if (
      promo.minimumAmount &&
      subtotal < toCents(promo.minimumAmount.toString())
    )
      throw new CheckoutError(
        `This code needs at least KES ${promo.minimumAmount}`,
      );
    discount =
      promo.type === "PERCENTAGE"
        ? Math.round((subtotal * Number(promo.value)) / 100)
        : toCents(promo.value.toString());
  }

  const settings = await getDb().platformSettings.findFirst();
  const net = subtotal - discount;
  if (net < 100)
    throw new CheckoutError("This code can’t be used on such a small order");
  const fee = settings?.customerPaysFee
    ? Math.round((net * Number(settings.feePercent)) / 100) +
      toCents(settings.feeFixed.toString())
    : 0;
  return { event, items, subtotal, discount, promo, fee, total: net + fee };
}

async function release(tx: Prisma.TransactionClient, orderId: string) {
  const held = await tx.ticketReservation.findMany({
    where: { orderId, status: "ACTIVE" },
    orderBy: { ticketTypeId: "asc" },
  });
  for (const r of held) {
    const claimed = await tx.ticketReservation.updateMany({
      where: { id: r.id, status: "ACTIVE" },
      data: { status: "EXPIRED" },
    });
    if (claimed.count)
      await tx.ticketType.update({
        where: { id: r.ticketTypeId },
        data: { reserved: { decrement: r.quantity } },
      });
  }
  const expired = await tx.order.updateMany({
    where: { id: orderId, status: "PENDING" },
    data: { status: "EXPIRED" },
  });
  const usage = await tx.promoCodeUsage.findUnique({ where: { orderId } });
  if (expired.count && usage) {
    await tx.promoCodeUsage.delete({ where: { orderId } });
    await tx.promoCode.update({
      where: { id: usage.promoCodeId },
      data: { used: { decrement: 1 } },
    });
  }
}

export const releaseOrder = (orderId: string) =>
  getDb().$transaction((tx) => release(tx, orderId));

export async function releaseExpired() {
  const stale = await getDb().ticketReservation.findMany({
    where: { status: "ACTIVE", expiresAt: { lt: new Date() } },
    distinct: ["orderId"],
    select: { orderId: true },
    take: 50,
  });
  for (const { orderId } of stale) await releaseOrder(orderId);
}

class SoldOut extends Error {}

/** Safe to call repeatedly from both the callback page and the webhook. */
export async function fulfil(reference: string) {
  const db = getDb();
  const payment = await db.payment.findUnique({ where: { reference } });
  if (!payment || payment.status === "SUCCESS") return;

  const result = await verify(reference);
  if (result.status !== "success") {
    const status =
      result.status === "failed"
        ? "FAILED"
        : result.status === "abandoned"
          ? "ABANDONED"
          : null;
    // The hold stays until it expires, so the customer can still retry.
    if (status)
      await db.payment.updateMany({
        where: { id: payment.id, status: { not: "SUCCESS" } },
        data: { status },
      });
    return;
  }
  if (
    result.amount !== toCents(payment.amount.toString()) ||
    result.currency !== payment.currency
  )
    throw new Error(`Amount mismatch for ${reference}`);

  const paid = {
    status: "SUCCESS" as const,
    channel: result.channel,
    paidAt: result.paid_at ? new Date(result.paid_at) : new Date(),
  };
  const claim = (tx: Prisma.TransactionClient) =>
    tx.payment.updateMany({
      where: { id: payment.id, status: { not: "SUCCESS" } },
      data: paid,
    });

  try {
    await db.$transaction(async (tx) => {
      if (!(await claim(tx)).count) return;
      const reservations = await tx.ticketReservation.findMany({
        where: { orderId: payment.orderId },
        orderBy: { ticketTypeId: "asc" },
      });
      for (const r of reservations) {
        const held = await tx.ticketReservation.updateMany({
          where: { id: r.id, status: "ACTIVE" },
          data: { status: "CONSUMED" },
        });
        if (held.count) {
          await tx.ticketType.update({
            where: { id: r.ticketTypeId },
            data: {
              reserved: { decrement: r.quantity },
              sold: { increment: r.quantity },
            },
          });
        } else {
          // Paid after the hold expired: sell only if stock remains.
          const n =
            await tx.$executeRaw`UPDATE "TicketType" SET sold = sold + ${r.quantity}
            WHERE id = ${r.ticketTypeId} AND quantity - sold - reserved >= ${r.quantity}`;
          if (!n) throw new SoldOut();
          await tx.ticketReservation.update({
            where: { id: r.id },
            data: { status: "CONSUMED" },
          });
        }
      }
      await tx.order.update({
        where: { id: payment.orderId },
        data: { status: "PAID" },
      });
      await issueTickets(tx, payment.orderId);
    });
  } catch (e) {
    if (!(e instanceof SoldOut)) throw e;
    await db.$transaction(async (tx) => {
      if (!(await claim(tx)).count) return;
      await tx.order.update({
        where: { id: payment.orderId },
        data: { status: "FAILED" },
      });
      await tx.auditLog.create({
        data: {
          action: "PAYMENT_NEEDS_REFUND",
          entity: "Order",
          entityId: payment.orderId,
        },
      });
    });
  }
}
