import { ActionForm } from "@/components/action-form";
import { PageHeader, panel } from "@/components/admin/ui";
import { control, Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import {
  assign,
  createValidator,
  deleteValidator,
  renameValidator,
  revoke,
} from "@/lib/actions/staff";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

export default async function Page() {
  await requireRole("ADMIN");
  const db = getDb();
  const [staff, events, stats] = await Promise.all([
    db.user.findMany({
      where: { role: "VALIDATOR", status: { not: "DELETED" } },
      include: {
        profile: true,
        validatorAssignments: {
          where: { revokedAt: null },
          include: { event: true },
        },
      },
      orderBy: { createdAt: "desc" },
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
    <main className="max-w-3xl space-y-6 p-4 sm:p-6">
      <PageHeader title="Staff" note="Validators and their assigned events" />

      <ActionForm
        action={createValidator}
        className={`${panel} grid gap-5 p-6 sm:grid-cols-2`}
      >
        <Field label="First name" name="firstName" required />
        <Field label="Last name" name="lastName" required />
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

      {!staff.length && (
        <p className={`${panel} p-8 text-center`}>No validators yet.</p>
      )}

      {staff.map((s) => (
        <section key={s.id} className={`${panel} flex flex-col gap-5 p-6`}>
          <div>
            <h2 className="text-lg font-bold">
              {s.profile?.firstName
                ? `${s.profile.firstName} ${s.profile.lastName ?? ""}`
                : "No name yet"}
            </h2>
            <p className="text-sm text-muted-foreground">{s.email}</p>
            <p className="pt-2 text-sm">
              {stats
                .filter((x) => x.validatorId === s.id)
                .map((x) => `${x.result.replace("_", " ")}: ${x._count}`)
                .join(" · ") || "No scans yet"}
            </p>
          </div>

          <ActionForm
            action={renameValidator.bind(null, s.id)}
            className="flex flex-wrap gap-3"
          >
            <input
              name="firstName"
              required
              defaultValue={s.profile?.firstName ?? ""}
              placeholder="First name"
              aria-label="First name"
              className={`${control} max-w-44`}
            />
            <input
              name="lastName"
              required
              defaultValue={s.profile?.lastName ?? ""}
              placeholder="Last name"
              aria-label="Last name"
              className={`${control} max-w-44`}
            />
            <Button type="submit" variant="outline">
              Save name
            </Button>
          </ActionForm>

          {s.validatorAssignments.map((a) => (
            <ActionForm
              key={a.id}
              action={revoke.bind(null, a.id)}
              className="flex items-center justify-between gap-3 border-t pt-4"
            >
              <span>{a.event.title}</span>
              <Button type="submit" size="sm" variant="outline">
                Revoke
              </Button>
            </ActionForm>
          ))}

          <ActionForm
            action={assign.bind(null, s.id)}
            className="flex gap-3 border-t pt-4"
          >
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

          <ActionForm
            action={deleteValidator.bind(null, s.id)}
            className="flex flex-wrap items-center justify-between gap-4 border-t pt-5"
          >
            <label className="flex items-center gap-3 text-sm">
              <input type="checkbox" required className="size-4" />
              Permanently delete this staff member
            </label>
            <Button
              type="submit"
              size="sm"
              variant="outline"
              className="text-destructive"
            >
              Delete staff
            </Button>
          </ActionForm>
        </section>
      ))}
    </main>
  );
}
