import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { control, Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { createRequest } from "@/lib/actions/support";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";

export default async function Page() {
  const user = await requireRole("CUSTOMER");
  const [orders, requests] = await Promise.all([
    getDb().order.findMany({
      where: { userId: user.id },
      include: { event: true },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    getDb().supportRequest.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
  ]);

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6">
      <Link href="/dashboard" className="text-sm underline">
        Back to events
      </Link>
      <h1 className="text-3xl font-bold">Support</h1>
      <ActionForm
        action={createRequest}
        className="grid gap-3 rounded-3xl border bg-card p-5"
      >
        <select name="topic" aria-label="Topic" className={control}>
          <option value="TICKET">Ticket complaint</option>
          <option value="PAYMENT">Payment issue</option>
          <option value="REFUND">Refund inquiry</option>
          <option value="GENERAL">Something else</option>
        </select>
        <select name="orderId" aria-label="Related order" className={control}>
          <option value="">No related order</option>
          {orders.map((o) => (
            <option key={o.id} value={o.id}>
              {o.event.title} · {formatDate(o.createdAt)}
            </option>
          ))}
        </select>
        <Field label="Subject" name="subject" required />
        <Field label="Message" name="message" area required />
        <Button type="submit">Send request</Button>
      </ActionForm>
      {requests.map((r) => (
        <div key={r.id} className="rounded-2xl border bg-card p-4">
          <p className="font-semibold">{r.subject}</p>
          <p className="text-sm text-muted-foreground">
            {r.status.replace("_", " ")} · {formatDate(r.createdAt)}
          </p>
        </div>
      ))}
    </main>
  );
}
