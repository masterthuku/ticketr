import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { control } from "@/components/field";
import { Button } from "@/components/ui/button";
import { askRefund } from "@/lib/actions/refunds";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole("CUSTOMER");
  const { id } = await params;
  const order = await getDb().order.findFirst({
    where: { id, userId: user.id },
    include: {
      event: true,
      payments: { include: { refunds: true } },
      items: { include: { tickets: true, ticketType: true } },
    },
  });
  if (!order) notFound();

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <h1 className="text-3xl font-bold">Request a refund</h1>
      <p className="whitespace-pre-line text-muted-foreground">
        {order.event.refundPolicy}
      </p>
      <ActionForm
        action={askRefund.bind(null, id)}
        className="space-y-3 rounded-3xl border bg-card p-5"
      >
        {order.items.flatMap((i) =>
          i.tickets
            .filter((t) => t.status === "VALID")
            .map((t) => (
              <label key={t.id} className="flex gap-2">
                <input type="checkbox" name="ticket" value={t.id} />{" "}
                {i.ticketType.name} · {t.code}
              </label>
            )),
        )}
        <textarea
          name="reason"
          required
          placeholder="Reason"
          aria-label="Reason"
          className={control}
        />
        <Button type="submit">Send request</Button>
      </ActionForm>
      {order.payments
        .flatMap((p) => p.refunds)
        .map((r) => (
          <p key={r.id}>
            KES {r.amount.toString()} · {r.status}
          </p>
        ))}
    </main>
  );
}
