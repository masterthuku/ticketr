import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { formatKes, toCents } from "@/lib/money";

export default async function Page() {
  const user = await requireRole("CUSTOMER");
  const orders = await getDb().order.findMany({
    where: { userId: user.id },
    include: { event: true, items: { include: { ticketType: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const money = (v: { toString(): string }) => formatKes(toCents(v.toString()));

  return (
    <main className="mx-auto max-w-3xl space-y-4 p-6">
      <Link href="/dashboard" className="text-sm underline">
        Back to events
      </Link>
      <h1 className="text-3xl font-bold">My orders</h1>
      {!orders.length && (
        <p className="text-muted-foreground">You have no orders yet.</p>
      )}
      {orders.map((o) => (
        <details key={o.id} className="rounded-2xl border bg-card p-5">
          <summary className="cursor-pointer font-semibold">
            {o.event.title} · {money(o.total)} · {o.status}
          </summary>
          <div className="space-y-1 pt-3 text-sm">
            <p>{formatDate(o.createdAt)}</p>
            <p>Reference: {o.reference}</p>
            {o.items.map((i) => (
              <p key={i.id}>
                {i.quantity} × {i.ticketType.name} at {money(i.unitPrice)}
              </p>
            ))}
            <p>Service fee: {money(o.serviceFee)}</p>
            <p className="font-bold">Total: {money(o.total)}</p>
          </div>
        </details>
      ))}
    </main>
  );
}
