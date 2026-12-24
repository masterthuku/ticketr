import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/admin/ui";
import { control, Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import { assign, createValidator, revoke } from "@/lib/actions/staff";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

export default async function Page() {
  await requireRole("ADMIN");
  const db = getDb();
  const [staff, events, stats] = await Promise.all([
    db.user.findMany({
      where: { role: "VALIDATOR" },
      include: {
        validatorAssignments: {
          where: { revokedAt: null },
          include: { event: true },
        },
      },
    }),
    db.event.findMany({
      where: { endsAt: { gt: new Date() } },
      select: { id: true, title: true },
    }),
    db.ticketValidation.groupBy({
      by: ["validatorId", "result"],
      _count: true,
    }),
  ]);
  return (
    <main className="max-w-3xl space-y-4 p-6">
      <PageHeader title="Staff" note="Validators and their assigned events" />
      <ActionForm
        action={createValidator}
        className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2"
      >
        <Field label="Email" name="email" type="email" required />
        <Field
          label="Temporary password"
          name="password"
          type="password"
          minLength={10}
          required
        />
        <Button type="submit">Create validator</Button>
      </ActionForm>
      {staff.map((s) => (
        <div key={s.id} className="space-y-3 rounded-2xl border bg-card p-4">
          <p className="font-semibold">{s.email}</p>
          <p className="text-sm">
            {stats
              .filter((x) => x.validatorId === s.id)
              .map((x) => `${x.result}: ${x._count}`)
              .join(" · ") || "No scans yet"}
          </p>
          {s.validatorAssignments.map((a) => (
            <ActionForm
              key={a.id}
              action={revoke.bind(null, a.id)}
              className="flex justify-between gap-2"
            >
              <span>{a.event.title}</span>
              <Button type="submit" size="sm" variant="outline">
                Revoke
              </Button>
            </ActionForm>
          ))}
          <ActionForm action={assign.bind(null, s.id)} className="flex gap-2">
            <select
              name="eventId"
              required
              aria-label="Event"
              className={control}
            >
              {events.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.title}
                </option>
              ))}
            </select>
            <Button type="submit">Assign</Button>
          </ActionForm>
        </div>
      ))}
    </main>
  );
}
