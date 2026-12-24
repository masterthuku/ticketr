import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, PageHeader, panel } from "@/components/admin/ui";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireRole("ADMIN");
  const { id } = await params;
  const db = getDb();
  const user = await db.user.findFirst({
    where: { id, role: "CUSTOMER" },
    include: {
      profile: true,
      orders: {
        include: { event: true },
        orderBy: { createdAt: "desc" },
        take: 30,
      },
      tickets: {
        include: { event: true },
        orderBy: { createdAt: "desc" },
        take: 30,
      },
      refundsRequested: { orderBy: { createdAt: "desc" }, take: 30 },
      supportRequests: { orderBy: { createdAt: "desc" }, take: 30 },
    },
  });
  if (!user) notFound();
  const logs = await db.auditLog.findMany({
    where: { entity: "User", entityId: id },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  const activity = [
    { at: user.createdAt, text: "Account created" },
    ...user.orders.map((o) => ({
      at: o.createdAt,
      text: `Order for ${o.event.title}: ${o.status}`,
    })),
    ...user.refundsRequested.map((r) => ({
      at: r.createdAt,
      text: `Refund of KES ${r.amount}: ${r.status}`,
    })),
    ...user.supportRequests.map((s) => ({
      at: s.createdAt,
      text: `Support request: ${s.subject}`,
    })),
    ...logs.map((l) => ({
      at: l.createdAt,
      text: l.action.replaceAll("_", " "),
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  const name =
    `${user.profile?.firstName ?? ""} ${user.profile?.lastName ?? ""}`.trim();

  return (
    <main className="max-w-4xl space-y-6 p-4 sm:p-6">
      <PageHeader title={name || user.email} note={user.email}>
        <Badge status={user.status} />
      </PageHeader>

      <section className={`${panel} space-y-4 p-6`}>
        <h2 className="text-xl font-semibold">Orders</h2>
        {user.orders.map((o) => (
          <Link
            key={o.id}
            href={`/admin/orders/${o.id}`}
            className="flex justify-between gap-3 border-t pt-4"
          >
            <span>
              {o.event.title} · KES {o.total.toString()}
            </span>
            <Badge status={o.status} />
          </Link>
        ))}
        {!user.orders.length && (
          <p className="text-muted-foreground">No orders yet.</p>
        )}
      </section>

      <section className={`${panel} space-y-4 p-6`}>
        <h2 className="text-xl font-semibold">Tickets</h2>
        {user.tickets.map((t) => (
          <div key={t.id} className="flex justify-between gap-3 border-t pt-4">
            <span>
              {t.event.title} ·{" "}
              <span className="font-mono text-sm">{t.code}</span>
            </span>
            <Badge status={t.status} />
          </div>
        ))}
        {!user.tickets.length && (
          <p className="text-muted-foreground">No tickets yet.</p>
        )}
      </section>

      <section className={`${panel} space-y-4 p-6`}>
        <h2 className="text-xl font-semibold">Activity</h2>
        {activity.map((a, i) => (
          <p
            key={i}
            className="flex flex-wrap justify-between gap-2 border-t pt-4 text-sm"
          >
            <span>{a.text}</span>
            <span className="text-muted-foreground">{formatDate(a.at)}</span>
          </p>
        ))}
      </section>
    </main>
  );
}
