import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Badge, PageHeader, panel } from "@/components/admin/ui";
import { control } from "@/components/field";
import { Button } from "@/components/ui/button";
import { setStatus } from "@/lib/actions/customers";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await requireRole("ADMIN");
  const { q = "" } = await searchParams;
  const users = await getDb().user.findMany({
    where: { role: "CUSTOMER", email: { contains: q, mode: "insensitive" } },
    include: {
      profile: true,
      _count: { select: { orders: true, tickets: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return (
    <main className="max-w-4xl space-y-4 p-4">
      <PageHeader title="Customers" note={`Showing ${users.length}`} />
      <form className="flex max-w-md gap-2">
        <input
          name="q"
          defaultValue={q}
          placeholder="Search by email"
          aria-label="Search"
          className={control}
        />
        <Button type="submit">Search</Button>
      </form>
      <div className={`${panel} divide-y`}>
        {users.map((u) => (
          <div key={u.id} className="flex flex-wrap items-center gap-3 p-4">
            <span
              aria-hidden
              className="bg-sunset grid size-10 place-items-center rounded-full font-bold text-white"
            >
              {u.email[0].toUpperCase()}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {u.profile?.firstName} {u.profile?.lastName}
              </p>
              <Link
                href={`/admin/orders?q=${encodeURIComponent(u.email)}`}
                className="text-sm break-all underline"
              >
                {u.email}
              </Link>
              <p className="text-sm text-muted-foreground">
                {u._count.orders} orders · {u._count.tickets} tickets
              </p>
            </div>
            <Link
              href={`/admin/customers/${u.id}`}
              className="text-sm font-semibold text-primary underline"
            >
              View profile
            </Link>
            <Badge status={u.status} />
            {u.status !== "DELETED" && (
              <ActionForm
                action={setStatus.bind(
                  null,
                  u.id,
                  u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE",
                )}
              >
                <Button type="submit" size="sm" variant="outline">
                  {u.status === "ACTIVE" ? "Suspend" : "Restore"}
                </Button>
              </ActionForm>
            )}
          </div>
        ))}
        {!users.length && (
          <p className="p-8 text-center">No customers found.</p>
        )}
      </div>
    </main>
  );
}
