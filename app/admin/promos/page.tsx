import { ActionForm } from "@/components/action-form";
import { control, Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { createPromo, togglePromo } from "@/lib/actions/promos";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

export default async function Page() {
  await requireRole("ADMIN");
  const [promos, events] = await Promise.all([
    getDb().promoCode.findMany({
      include: { event: true },
      orderBy: { createdAt: "desc" },
    }),
    getDb().event.findMany({ select: { id: true, title: true } }),
  ]);
  return (
    <main className="max-w-4xl space-y-6 p-6">
      <h1 className="text-3xl font-bold">Promo codes</h1>
      <ActionForm
        action={createPromo}
        className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2"
      >
        <Field label="Code" name="code" required />
        <label className="space-y-1 text-sm font-medium">
          <span>Type</span>
          <select name="type" className={control}>
            <option value="PERCENTAGE">Percentage</option>
            <option value="FIXED">Fixed KES</option>
          </select>
        </label>
        <Field
          label="Value"
          name="value"
          type="number"
          min={1}
          step="0.01"
          required
        />
        <label className="space-y-1 text-sm font-medium">
          <span>Event</span>
          <select name="eventId" className={control}>
            <option value="">All events</option>
            {events.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title}
              </option>
            ))}
          </select>
        </label>
        <Field
          label="Minimum purchase (KES)"
          name="minimumAmount"
          type="number"
          min={1}
        />
        <Field
          label="Total uses (blank = unlimited)"
          name="usageLimit"
          type="number"
          min={1}
        />
        <Field
          label="Uses per customer"
          name="perUserLimit"
          type="number"
          min={1}
        />
        <Field label="Expires" name="expiresAt" type="datetime-local" />
        <Button type="submit">Create code</Button>
      </ActionForm>
      {promos.map((p) => (
        <div
          key={p.id}
          className="flex items-center justify-between gap-3 rounded-2xl border bg-card p-4"
        >
          <p>
            <strong>{p.code}</strong> · {p.value.toString()}
            {p.type === "PERCENTAGE" ? "%" : " KES"} ·{" "}
            {p.event?.title ?? "All events"} · used {p.used}
            {p.usageLimit ? `/${p.usageLimit}` : ""}
          </p>
          <ActionForm action={togglePromo.bind(null, p.id, !p.active)}>
            <Button type="submit" variant="outline">
              {p.active ? "Disable" : "Enable"}
            </Button>
          </ActionForm>
        </div>
      ))}
    </main>
  );
}
