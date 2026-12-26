import Link from "next/link";
import { control } from "@/components/field";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { filterSchema, orderWhere } from "@/lib/sales";
import { Badge } from "@/components/admin/ui";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  await requireRole("ADMIN");
  const f = filterSchema.parse(await searchParams);
  const db = getDb();
  const [orders, events] = await Promise.all([
    db.order.findMany({
      where: orderWhere(f),
      include: { user: true, event: true },
      orderBy: { createdAt: "desc" },
      skip: (f.page - 1) * 25,
      take: 26,
    }),
    db.event.findMany({ select: { id: true, title: true } }),
  ]);
  const query = (extra: object = {}) =>
    new URLSearchParams(
      Object.entries({ ...f, ...extra })
        .filter(([, v]) => v)
        .map(([k, v]) => [k, String(v)]),
    ).toString();

  return (
    <main className="space-y-4 p-6">
      <h1 className="text-3xl font-bold">Orders</h1>
      <form className="flex flex-wrap gap-2">
        <input
          name="q"
          defaultValue={f.q}
          placeholder="Email or reference"
          aria-label="Search"
          className={`${control} max-w-56`}
        />
        <select
          name="event"
          defaultValue={f.event ?? ""}
          aria-label="Event"
          className={`${control} max-w-56`}
        >
          <option value="">All events</option>
          {events.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title}
            </option>
          ))}
        </select>
        <select
          name="status"
          defaultValue={f.status ?? ""}
          aria-label="Status"
          className={`${control} max-w-48`}
        >
          <option value="">All statuses</option>
          {["PENDING", "PAID", "FAILED", "EXPIRED", "REFUNDED"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <input
          type="date"
          name="from"
          defaultValue={f.from}
          aria-label="From"
          className={`${control} max-w-44`}
        />
        <input
          type="date"
          name="to"
          defaultValue={f.to}
          aria-label="To"
          className={`${control} max-w-44`}
        />
        <Button type="submit">Filter</Button>
        <Button asChild variant="outline">
          <a href={`/admin/orders/export?${query()}`}>Export CSV</a>
        </Button>
        <Button asChild variant="outline">
          <a href={`/admin/orders/export?${query()}&format=xlsx`}>
            Export Excel
          </a>
        </Button>
      </form>
      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted text-xs">
            <tr className="border-t">
              {[
                "Reference",
                "Customer",
                "Event",
                "Total",
                "Status",
                "Date",
              ].map((h) => (
                <th key={h} className="p-3">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {orders.slice(0, 25).map((o) => (
              <tr key={o.id} className="border-t">
                <td className="p-3">
                  <Link
                    href={`/admin/orders/${o.id}`}
                    className="text-primary underline"
                  >
                    {o.reference.slice(0, 12)}
                  </Link>
                </td>
                <td className="p-3">{o.user.email}</td>
                <td className="p-3">{o.event.title}</td>
                <td className="p-3">
                  {o.currency} {o.total.toString()}
                </td>
                <td className="p-3">
                  <Badge status={o.status} />
                </td>
                <td className="p-3">{formatDate(o.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!orders.length && <p className="p-4">No orders match.</p>}
      </div>
      <nav className="flex gap-4 underline">
        {f.page > 1 && (
          <Link href={`?${query({ page: f.page - 1 })}`}>Previous</Link>
        )}
        {orders.length > 25 && (
          <Link href={`?${query({ page: f.page + 1 })}`}>Next</Link>
        )}
      </nav>
    </main>
  );
}
