import "server-only";
import { Resend } from "resend";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { ticketPdf } from "./ticket-pdf";

type Mail = { subject: string; body: string; path: string };
type Item = { userId: string; dedupeKey: string; type: string; payload: Mail };

const item = (
  userId: string,
  type: string,
  id: string,
  subject: string,
  body: string,
  path = "/dashboard/tickets",
): Item => ({
  userId,
  type,
  dedupeKey: `${type}:${id}`,
  payload: { subject, body, path },
});

export const queue = (data: Item[]) =>
  getDb().notification.createMany({ data, skipDuplicates: true });

export async function queueChange(
  eventId: string,
  title: string,
  startsAt: Date,
  venue: string,
) {
  const holders = await getDb().ticket.findMany({
    where: { eventId, status: "VALID" },
    distinct: ["userId"],
    select: { userId: true },
  });
  await queue(
    holders.map((h) =>
      item(
        h.userId,
        "changed",
        `${eventId}:${h.userId}:${startsAt.getTime()}:${venue}`,
        `Changes to ${title}`,
        `The event is now on ${formatDate(startsAt)} at ${venue}.`,
      ),
    ),
  );
}

async function collect() {
  const db = getDb();
  const since = new Date(Date.now() - 3 * 86_400_000);
  const soon = new Date(Date.now() + 48 * 3_600_000);
  const recent = { updatedAt: { gt: since } };

  const [users, orders, failed, refunds, tickets] = await Promise.all([
    db.user.findMany({
      where: { role: "CUSTOMER", status: "ACTIVE", createdAt: { gt: since } },
    }),
    db.order.findMany({
      where: { status: "PAID", ...recent },
      include: { event: true },
    }),
    db.payment.findMany({
      where: { status: "FAILED", ...recent },
      include: { order: { include: { event: true } } },
    }),
    db.refund.findMany({
      where: recent,
      include: { payment: { include: { order: true } } },
    }),
    db.ticket.findMany({
      where: {
        OR: [
          {
            status: "VALID",
            event: {
              status: "PUBLISHED",
              startsAt: { gt: new Date(), lt: soon },
            },
          },
          { event: { status: "CANCELLED", ...recent } },
        ],
      },
      distinct: ["eventId", "userId"],
      include: { event: true },
    }),
  ]);

  const status = {
    REQUESTED: "received",
    PROCESSING: "approved",
    REJECTED: "rejected",
    COMPLETED: "completed",
    FAILED: "failed",
    APPROVED: "approved",
  };

  await queue([
    ...users.map((u) =>
      item(
        u.id,
        "welcome",
        u.id,
        "Welcome to Ticketr",
        "Your account is ready.",
        "/dashboard",
      ),
    ),
    ...orders.map((o) =>
      item(
        o.userId,
        "purchase",
        o.id,
        `Your tickets for ${o.event.title}`,
        `Payment confirmed: KES ${o.total}. Reference ${o.reference}. Open your account to view or download your tickets.`,
      ),
    ),
    ...failed.map((p) =>
      item(
        p.order.userId,
        "payment-failed",
        p.id,
        "Payment failed",
        `Your payment for ${p.order.event.title} didn’t go through.`,
        "/dashboard/orders",
      ),
    ),
    ...refunds.map((r) =>
      item(
        r.payment.order.userId,
        `refund-${status[r.status]}`,
        r.id,
        `Refund ${status[r.status]}`,
        `Your refund of KES ${r.amount} is ${status[r.status]}.`,
        "/dashboard/orders",
      ),
    ),
    ...tickets.map((t) =>
      t.event.status === "CANCELLED"
        ? item(
            t.userId,
            "cancelled",
            `${t.eventId}:${t.userId}`,
            `${t.event.title} is cancelled`,
            "You can request a refund from your orders.",
            "/dashboard/orders",
          )
        : item(
            t.userId,
            "reminder",
            `${t.eventId}:${t.userId}`,
            `Reminder: ${t.event.title}`,
            `Starts ${formatDate(t.event.startsAt)} at ${t.event.venue}.`,
          ),
    ),
  ]);
}

const escape = (s: string) =>
  s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const template = ({ subject, body, path }: Mail) => `
<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto">
  <div style="background:#d11f5a;color:#fff;padding:20px;border-radius:16px 16px 0 0;font-size:22px">Ticketr</div>
  <div style="padding:20px;border:1px solid #f5ddd5">
    <h2>${escape(subject)}</h2><p>${escape(body)}</p>
    <a href="${process.env.APP_URL}${path}" style="color:#d11f5a;font-weight:bold">Open Ticketr</a>
  </div>
</div>`;

export async function runNotifications() {
  await collect();
  const db = getDb();
  const resend = new Resend(process.env.RESEND_API_KEY);
  const pending = await db.notification.findMany({
    where: { status: "PENDING" },
    include: { user: true },
    orderBy: { createdAt: "asc" },
    take: 40,
  });

  for (const n of pending) {
    const mail = n.payload as Mail;
    const tickets =
      n.type === "purchase"
        ? await db.ticket.findMany({
            where: {
              orderItem: { orderId: n.dedupeKey.split(":")[1] },
              status: "VALID",
            },
            include: { event: true, ticketType: true },
            orderBy: { code: "asc" },
          })
        : [];
    const attachments = await Promise.all(
      tickets.map(async (t) => ({
        filename: `${t.code}.pdf`,
        content: await ticketPdf(t),
      })),
    );
    const { error } = await resend.emails.send(
      {
        from: process.env.EMAIL_FROM!,
        to: n.user.email,
        subject: mail.subject,
        html: template(mail),
        attachments,
      },
      { idempotencyKey: n.dedupeKey },
    );
    if (error) console.error(n.dedupeKey, error.message);
    const gaveUp = error && Date.now() - n.createdAt.getTime() > 86_400_000;
    if (!error || gaveUp) {
      await db.notification.update({
        where: { id: n.id },
        data: error
          ? { status: "FAILED" }
          : { status: "SENT", sentAt: new Date() },
      });
    }
    await new Promise((r) => setTimeout(r, 600)); // stay under Resend's rate limit
  }
  return pending.length;
}
