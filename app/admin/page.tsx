import Link from "next/link";
import { control } from "@/components/field";
import { SalesChart } from "@/components/sales-chart";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { formatKes, toCents } from "@/lib/money";
import { filterSchema, range, SOLD } from "@/lib/sales";
import { PageHeader, panel } from "@/components/admin/ui";
import { Banknote, CalendarCheck, CalendarClock, ReceiptText, RotateCcw, Ticket, Users } from "lucide-react";

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  await requireRole("ADMIN");
  const f = filterSchema.parse(await searchParams);
  const db = getDb();
  const order = { eventId: f.event, status: { in: [...SOLD] } };
  const paid = { status: "SUCCESS" as const, paidAt: range(f), order };
  const now = new Date();

  const [revenue, orders, tickets, customers, active, upcoming, refunds, payments, events] = await Promise.all([
    db.payment.aggregate({ where: paid, _sum: { amount: true } }),
    db.order.count({ where: { ...order, createdAt: range(f) } }),
    db.ticket.count({ where: { eventId: f.event, createdAt: range(f) } }),
    db.user.count({ where: { role: "CUSTOMER", status: { not: "DELETED" } } }),
    db.event.count({ where: { status: "PUBLISHED", endsAt: { gt: now } } }),
    db.event.count({ where: { status: "PUBLISHED", startsAt: { gt: now } } }),
    db.refund.count({ where: { status: "REQUESTED" } }),
    db.payment.findMany({ where: paid, orderBy: { paidAt: "desc" }, include: { order: { include: { user: true, event: true } } }, take: 1000 }),
    db.event.findMany({ select: { id: true, title: true }, orderBy: { createdAt: "desc" } }),
  ]);

  const byDay = new Map<string, number>();
  for (const p of [...payments].reverse()) {
    const key = p.paidAt!.toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" });
    byDay.set(key, (byDay.get(key) ?? 0) + toCents(p.amount.toString()));
  }

    const cards = [
    { label: "Tickets sold", value: tickets, icon: Ticket },
    { label: "Orders", value: orders, icon: ReceiptText },
    { label: "Customers", value: customers, icon: Users },
    { label: "Active events", value: active, icon: CalendarCheck },
    { label: "Upcoming events", value: upcoming, icon: CalendarClock },
    { label: "Pending refunds", value: refunds, icon: RotateCcw },
  ];

  return (
    <main className="space-y-5 p-4">
      <PageHeader title="Overview" note="Sales and activity at a glance" />
      <form className={`${panel} flex flex-wrap gap-2 p-3`}>
        <select name="event" defaultValue={f.event ?? ""} aria-label="Event" className={`${control} max-w-64`}>
          <option value="">All events</option>
          {events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
        </select>
        <input type="date" name="from" defaultValue={f.from} aria-label="From" className={`${control} max-w-44`} />
        <input type="date" name="to" defaultValue={f.to} aria-label="To" className={`${control} max-w-44`} />
        <Button type="submit">Filter</Button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-sunset rounded-2xl p-5 text-white sm:col-span-2">
          <Banknote aria-hidden className="mb-2 size-6" />
          <p className="text-sm text-white/85">Revenue</p>
          <p className="font-display text-4xl font-bold">
            {formatKes(toCents(revenue._sum.amount?.toString() ?? "0"))}
          </p>
        </div>
        {cards.map(({ label, value, icon: Icon }) => (
          <div key={label} className={`${panel} p-5`}>
            <Icon aria-hidden className="mb-2 size-9 rounded-xl bg-muted p-2 text-primary" />
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="font-display text-3xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      <section className={`${panel} p-5`}>
        <h2 className="mb-3 text-xl font-semibold">Daily sales</h2>
        <SalesChart data={[...byDay].map(([day, cents]) => ({ day, total: cents / 100 }))} />
      </section>

      <section className={`${panel} p-5`}>
        <h2 className="mb-3 text-xl font-semibold">Recent purchases</h2>
        {payments.slice(0, 8).map((p) => (
          <Link key={p.id} href={`/admin/orders/${p.orderId}`}
            className="flex flex-wrap justify-between gap-2 border-t py-3 text-sm hover:text-primary">
            <span>
              <strong className="block">{p.order.event.title}</strong>
              <span className="text-muted-foreground">{p.order.user.email}</span>
            </span>
            <span className="text-right">
              <strong className="block">{formatKes(toCents(p.amount.toString()))}</strong>
              <span className="text-muted-foreground">{formatDate(p.paidAt!)}</span>
            </span>
          </Link>
        ))}
        {!payments.length && <p className="text-muted-foreground">No sales in this period.</p>}
      </section>
    </main>
  );
}
