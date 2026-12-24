import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { Badge, PageHeader, panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { reconcile } from "@/lib/actions/records";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";

export default async function Page() {
  await requireRole("ADMIN");
  const payments = await getDb().payment.findMany({
    include: { order: { include: { user: true, event: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <main className="max-w-4xl space-y-4 p-4">
      <PageHeader title="Payments" note="Latest 100 Paystack transactions" />
      <div className={`${panel} divide-y`}>
        {payments.map((p) => (
          <div
            key={p.id}
            className="flex flex-wrap items-center justify-between gap-3 p-4"
          >
            <div>
              <p className="font-semibold">
                KES {p.amount.toString()} · {p.order.event.title}
              </p>
              <p className="text-sm text-muted-foreground">
                {p.order.user.email} · {p.channel ?? "no method"} ·{" "}
                {formatDate(p.createdAt)}
              </p>
              <Link
                href={`/admin/orders/${p.orderId}`}
                className="font-mono text-xs underline"
              >
                {p.reference}
              </Link>
              {p.status === "SUCCESS" && p.order.status === "FAILED" && (
                <p className="text-sm font-bold text-destructive">
                  Paid but sold out: refund needed
                </p>
              )}
            </div>
            <Badge status={p.status} />
            {p.status !== "SUCCESS" && (
              <ActionForm action={reconcile.bind(null, p.reference)}>
                <Button type="submit" size="sm" variant="outline">
                  Check with Paystack
                </Button>
              </ActionForm>
            )}
          </div>
        ))}
        {!payments.length && (
          <p className="p-8 text-center">No payments yet.</p>
        )}
      </div>
    </main>
  );
}
