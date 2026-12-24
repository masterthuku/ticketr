import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { issueTickets } from "@/lib/tickets";

export default async function Page() {
  const user = await requireRole("CUSTOMER");
  const db = getDb();

  // Covers orders paid before ticket issuing was added.
  const missing = await db.order.findMany({
    where: {
      userId: user.id,
      status: "PAID",
      items: { some: { tickets: { none: {} } } },
    },
    select: { id: true },
  });
  for (const { id } of missing)
    await db.$transaction((tx) => issueTickets(tx, id));

  const tickets = await db.ticket.findMany({
    where: { userId: user.id },
    include: { event: true, ticketType: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="text-3xl font-bold">My tickets</h1>
      {!tickets.length && (
        <p className="rounded-3xl border bg-card p-8 text-center">
          No tickets yet.{" "}
          <Link href="/dashboard" className="underline">
            Find an event
          </Link>
        </p>
      )}
      {tickets.map((t) => (
        <Link
          key={t.id}
          href={`/dashboard/tickets/${t.id}`}
          className="flex overflow-hidden rounded-3xl border bg-card shadow-sm hover:shadow-lg"
        >
          <span className="bg-sunset w-4 shrink-0" />
          <span className="flex-1 p-5">
            <strong className="font-display block text-xl">
              {t.event.title}
            </strong>
            <span className="text-sm text-muted-foreground">
              {formatDate(t.event.startsAt)} · {t.event.venue}
            </span>
          </span>
          <span className="flex flex-col items-center justify-center gap-1 border-l-2 border-dashed p-4 text-sm">
            <strong>{t.ticketType.name}</strong>
            <span
              className={
                t.status === "VALID" ? "text-success" : "text-muted-foreground"
              }
            >
              {t.status}
            </span>
          </span>
        </Link>
      ))}
    </main>
  );
}
