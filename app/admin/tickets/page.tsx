import { ActionForm } from "@/components/action-form";
import { Badge, PageHeader, panel } from "@/components/admin/ui";
import { control } from "@/components/field";
import { Button } from "@/components/ui/button";
import { cancelTicket } from "@/lib/actions/records";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireRole("ADMIN");
  const { q = "" } = await searchParams;
  const contains = { contains: q.trim(), mode: "insensitive" as const };
  const tickets = await getDb().ticket.findMany({
    where: q ? { OR: [{ code: contains }, { user: { email: contains } }, { event: { title: contains } }] } : {},
    include: { event: true, user: true, ticketType: true },
    orderBy: { createdAt: "desc" }, take: 50,
  });

  return (
    <main className="max-w-4xl space-y-4 p-4">
      <PageHeader title="Tickets" note="Latest 50 matching tickets" />
      <form className="flex max-w-md gap-2">
        <input name="q" defaultValue={q} placeholder="Code, email or event" aria-label="Search" className={control} />
        <Button type="submit">Search</Button>
      </form>
      <div className={`${panel} divide-y`}>
        {tickets.map((t) => (
          <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="font-mono font-semibold">{t.code}</p>
              <p className="text-sm">{t.event.title} · {t.ticketType.name}</p>
              <p className="text-sm text-muted-foreground">{t.user.email}</p>
            </div>
            <Badge status={t.status} />
            {t.status === "VALID" && (
              <ActionForm action={cancelTicket.bind(null, t.id)} className="flex items-center gap-2">
                <label className="flex gap-1 text-xs"><input type="checkbox" required /> Confirm</label>
                <Button type="submit" size="sm" variant="outline">Cancel ticket</Button>
              </ActionForm>
            )}
          </div>
        ))}
        {!tickets.length && <p className="p-8 text-center">No tickets found.</p>}
      </div>
    </main>
  );
}