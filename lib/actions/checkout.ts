"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";
import type { ActionState } from "@/lib/actions/events";
import { requireRole } from "@/lib/auth";
import {
  CheckoutError,
  quote,
  releaseExpired,
  releaseOrder,
} from "@/lib/checkout";
import { getDb } from "@/lib/db";
import { getEnv } from "@/lib/env";
import { initialize } from "@/lib/paystack";
import { allow } from "../rate-limit";

const amount = (cents: number) => (cents / 100).toFixed(2);

export async function pay(
  eventId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const user = await requireRole("CUSTOMER");
  if (!(await allow(`pay:${user.id}`, 5, 60))) return { error: "Too many attempts. Wait a minute." };
  const db = getDb();
  let url: string;
  let orderId: string | undefined;
  try {
    await releaseExpired();
    const q = await quote(eventId, (k) => form.get(k));
    const pending = await db.order.count({
      where: {
        userId: user.id,
        status: "PENDING",
        createdAt: { gt: new Date(Date.now() - 15 * 60_000) },
      },
    });
    if (pending >= 3)
      return {
        error: "You have unfinished orders. Try again in a few minutes.",
      };

    const reference = `TKT-${randomUUID()}`;
    const expiresAt = new Date(Date.now() + 15 * 60_000);

    orderId = await db.$transaction(async (tx) => {
      const items = [...q.items].sort((a, b) => a.id.localeCompare(b.id));
      for (const i of items) {
        // One conditional update, so two buyers cannot take the same seat.
        const n =
          await tx.$executeRaw`UPDATE "TicketType" SET reserved = reserved + ${i.quantity}
          WHERE id = ${i.id} AND active AND quantity - sold - reserved >= ${i.quantity}`;
        if (!n) throw new CheckoutError(`Not enough ${i.name} tickets left`);
      }
      const order = await tx.order.create({
        data: {
          reference,
          userId: user.id,
          eventId,
          subtotal: amount(q.subtotal),
          serviceFee: amount(q.fee),
          total: amount(q.total),
          discount: amount(q.discount),
          items: {
            create: items.map((i) => ({
              ticketTypeId: i.id,
              quantity: i.quantity,
              unitPrice: amount(i.price),
            })),
          },
          payments: { create: { reference, amount: amount(q.total) } },
          ticketReservations: {
            create: items.map((i) => ({
              ticketTypeId: i.id,
              userId: user.id,
              quantity: i.quantity,
              expiresAt,
            })),
          },
        },
      });
      if (q.promo) {
        // This update locks the code, so limits hold when buyers check out together.
        const n = await tx.$executeRaw`UPDATE "PromoCode" SET used = used + 1
          WHERE id = ${q.promo.id} AND active AND ("usageLimit" IS NULL OR used < "usageLimit")`;
        const mine = await tx.promoCodeUsage.count({
          where: { promoCodeId: q.promo.id, userId: user.id },
        });
        if (
          !n ||
          (q.promo.perUserLimit !== null && mine >= q.promo.perUserLimit)
        )
          throw new CheckoutError("You can’t use that promo code again");
        await tx.promoCodeUsage.create({
          data: { promoCodeId: q.promo.id, userId: user.id, orderId: order.id },
        });
      }
      return order.id;
    });

    const result = await initialize({
      email: user.email,
      amount: q.total,
      currency: "KES",
      reference,
      callback_url: `${getEnv().APP_URL}/checkout/callback`,
    });
    url = result.authorization_url;
  } catch (e) {
    if (orderId) await releaseOrder(orderId);
    if (e instanceof CheckoutError) return { error: e.message };
    console.error(e);
    return { error: "We couldn’t start your payment. Please try again." };
  }
  redirect(url);
}
