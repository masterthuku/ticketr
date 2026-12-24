import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("ADMIN");
  const o = await getDb().order.findUnique({
    where: { id: (await params).id },
    include: {
      user: true,
      event: true,
      payments: true,
      items: { include: { ticketType: true, tickets: true } },
    },
  });
  if (!o) notFound();
  return (
    <main className="space-y-4 p-6">
      <h1 className="text-2xl font-bold">{o.reference}</h1>
      {["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(o.status) && (
        <a
          href={`/admin/orders/${o.id}/receipt`}
          className="text-primary underline"
        >
          Download receipt
        </a>
      )}
      <p>
        {o.user.email} · {o.event.title} · {o.status} ·{" "}
        {formatDate(o.createdAt)}
      </p>
      <p>
        Subtotal {o.subtotal.toString()} + fee {o.serviceFee.toString()} = KES{" "}
        {o.total.toString()}
      </p>
      <h2 className="text-xl font-semibold">Payments</h2>
      {o.payments.map((p) => (
        <p key={p.id}>
          {p.provider} · {p.status} · {p.channel ?? "no method yet"} · KES{" "}
          {p.amount.toString()}
        </p>
      ))}
      <h2 className="text-xl font-semibold">Tickets</h2>
      {o.items.map((i) => (
        <div key={i.id}>
          <p className="font-semibold">
            {i.quantity} × {i.ticketType.name}
          </p>
          {i.tickets.map((t) => (
            <p key={t.id} className="font-mono text-sm">
              {t.code} · {t.status}
            </p>
          ))}
        </div>
      ))}
    </main>
  );
}
