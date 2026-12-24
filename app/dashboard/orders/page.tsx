import Link from "next/link";
import { Badge } from "@/components/admin/ui";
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
    <main className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="text-3xl font-bold">My orders</h1>
      {!orders.length && (
        <p className="rounded-3xl border bg-card p-8 text-center">
          You have no orders yet.
        </p>
      )}
      {orders.map((o) => (
        <details
          key={o.id}
          className="rounded-3xl border bg-card p-5 shadow-sm"
        >
          <summary className="cursor-pointer">
            <span className="font-display text-lg font-bold">
              {o.event.title}
            </span>
            <span className="mt-2 flex items-center justify-between">
              <strong>{money(o.total)}</strong>
              <Badge status={o.status} />
            </span>
          </summary>
          <div className="mt-4 space-y-2 border-t border-dashed pt-4 text-sm">
            <p className="text-muted-foreground">
              {formatDate(o.createdAt)} · {o.reference}
            </p>
            {o.items.map((i) => (
              <p key={i.id}>
                {i.quantity} × {i.ticketType.name} at {money(i.unitPrice)}
              </p>
            ))}
            <p>Discount: {money(o.discount)}</p>
            <p>Service fee: {money(o.serviceFee)}</p>
            {["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(o.status) && (
              <a
                href={`/dashboard/orders/${o.id}/receipt`}
                className="mr-4 font-semibold text-primary underline"
              >
                Download receipt
              </a>
            )}
            {(o.status === "PAID" || o.status === "PARTIALLY_REFUNDED") && (
              <Link
                href={`/dashboard/orders/${o.id}/refund`}
                className="font-semibold text-primary underline"
              >
                Request refund
              </Link>
            )}
          </div>
        </details>
      ))}
    </main>
  );
}
