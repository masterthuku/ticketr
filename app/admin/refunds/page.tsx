import { ActionForm } from "@/components/action-form";
import { Badge, PageHeader, panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { reviewRefund } from "@/lib/actions/refunds";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";

export default async function Page() {
  await requireRole("ADMIN");
  const refunds = await getDb().refund.findMany({
    include: {
      requestedBy: true,
      payment: { include: { order: { include: { event: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <main className="max-w-4xl space-y-4 p-4">
      <PageHeader
        title="Refunds"
        note="Review requests and follow their progress"
      />
      {!refunds.length && (
        <p className={`${panel} p-8 text-center`}>No refund requests.</p>
      )}
      {refunds.map((r) => (
        <article key={r.id} className={`${panel} space-y-3 p-5`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-2xl font-bold">
              KES {r.amount.toString()}
            </p>
            <Badge status={r.status} />
          </div>
          <p className="font-semibold">{r.payment.order.event.title}</p>
          <p className="text-sm text-muted-foreground">
            {r.requestedBy.email} · {formatDate(r.createdAt)}
          </p>
          <p className="rounded-xl bg-muted p-3 text-sm">{r.reason}</p>
          <p className="font-mono text-xs text-muted-foreground">
            {r.providerReference}
          </p>
          <div className="flex gap-2">
            {r.status === "REQUESTED" && (
              <>
                <ActionForm action={reviewRefund.bind(null, r.id, "approve")}>
                  <Button type="submit">Approve refund</Button>
                </ActionForm>
                <ActionForm action={reviewRefund.bind(null, r.id, "reject")}>
                  <Button type="submit" variant="outline">
                    Reject
                  </Button>
                </ActionForm>
              </>
            )}
            {r.status === "PROCESSING" && (
              <ActionForm action={reviewRefund.bind(null, r.id, "sync")}>
                <Button type="submit" variant="outline">
                  Check status
                </Button>
              </ActionForm>
            )}
          </div>
        </article>
      ))}
    </main>
  );
}
