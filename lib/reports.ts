import "server-only";
import { getDb } from "@/lib/db";

export const REPORTS = {
  daily: "Daily sales",
  weekly: "Weekly sales",
  monthly: "Monthly sales",
  events: "Sales and revenue per event",
  categories: "Sales per ticket category",
  refunds: "Refunds",
  payments: "Payments",
  validations: "Ticket validations",
} as const;
export type ReportKey = keyof typeof REPORTS;
export type Table = { head: string[]; rows: (string | number)[][] };

const day = (d: Date) =>
  d.toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
const cents = (v: { toString(): string }) =>
  Math.round(Number(v.toString()) * 100);
const kes = (c: number) => (c / 100).toFixed(2);

function monday(d: Date) {
  const date = new Date(`${day(d)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
  return date.toISOString().slice(0, 10);
}

/** Adds up numbers for rows that share a label. */
function group(entries: [string, number[]][]) {
  const map = new Map<string, number[]>();
  for (const [key, values] of entries) {
    const total = map.get(key);
    map.set(key, total ? total.map((n, i) => n + values[i]) : values);
  }
  return [...map].sort(([a], [b]) => a.localeCompare(b));
}

export async function buildReport(
  key: ReportKey,
  from: string,
  to: string,
): Promise<Table> {
  const db = getDb();
  const range = {
    gte: new Date(`${from}T00:00:00+03:00`),
    lte: new Date(`${to}T23:59:59.999+03:00`),
  };

  if (key === "refunds") {
    const rows = await db.refund.findMany({
      where: { createdAt: range },
      include: { payment: true },
      orderBy: { createdAt: "asc" },
    });
    return {
      head: ["Date", "Payment", "Amount", "Status"],
      rows: rows.map((r) => [
        day(r.createdAt),
        r.payment.reference,
        r.amount.toString(),
        r.status,
      ]),
    };
  }
  if (key === "validations") {
    const rows = await db.ticketValidation.findMany({
      where: { createdAt: range },
      include: { event: true, validator: true, ticket: true },
      orderBy: { createdAt: "asc" },
    });
    return {
      head: ["Date", "Event", "Validator", "Ticket", "Result"],
      rows: rows.map((r) => [
        day(r.createdAt),
        r.event.title,
        r.validator.email,
        r.ticket?.code ?? "",
        r.result,
      ]),
    };
  }
  if (key === "payments") {
    const rows = await db.payment.findMany({
      where: { createdAt: range },
      orderBy: { createdAt: "asc" },
    });
    return {
      head: ["Date", "Reference", "Method", "Amount", "Status"],
      rows: rows.map((p) => [
        day(p.createdAt),
        p.reference,
        p.channel ?? "",
        p.amount.toString(),
        p.status,
      ]),
    };
  }

  const payments = await db.payment.findMany({
    where: { status: "SUCCESS", paidAt: range },
    include: {
      refunds: { where: { status: "COMPLETED" } },
      order: {
        include: { event: true, items: { include: { ticketType: true } } },
      },
    },
  });

  if (key === "categories") {
    const items = payments
      .filter((p) => p.order.status !== "FAILED")
      .flatMap((p) =>
        p.order.items.map((i): [string, number[]] => [
          `${p.order.event.title} - ${i.ticketType.name}`,
          [i.quantity, i.quantity * cents(i.unitPrice)],
        ]),
      );
    return {
      head: ["Category", "Tickets", "Face value (KES)"],
      rows: group(items).map(([k, [qty, value]]) => [k, qty, kes(value)]),
    };
  }

  const label = (p: (typeof payments)[number]) =>
    key === "events"
      ? p.order.event.title
      : key === "weekly"
        ? monday(p.paidAt!)
        : key === "monthly"
          ? day(p.paidAt!).slice(0, 7)
          : day(p.paidAt!);
  const rows = group(
    payments.map((p) => [
      label(p),
      [1, cents(p.amount), p.refunds.reduce((n, r) => n + cents(r.amount), 0)],
    ]),
  );
  return {
    head: [
      key === "events" ? "Event" : "Period",
      "Payments",
      "Gross",
      "Refunded",
      "Net",
    ],
    rows: rows.map(([k, [count, gross, back]]) => [
      k,
      count,
      kes(gross),
      kes(back),
      kes(gross - back),
    ]),
  };
}
