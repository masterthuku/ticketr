import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { control } from "@/components/field";
import { Button } from "@/components/ui/button";
import { addCategory } from "@/lib/actions/events";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { Badge, PageHeader, panel } from "@/components/admin/ui";

export default async function Page() {
  await requireRole("ADMIN");
  const events = await getDb().event.findMany({
    include: { ticketTypes: true }, orderBy: { createdAt: "desc" }, take: 50,
  });
   return (
    <main className="space-y-5 p-4">
      <PageHeader title="Events" note="Create, publish and track ticket sales">
        <Button asChild><Link href="/admin/events/create">Create event</Link></Button>
      </PageHeader>
      <ActionForm action={addCategory} className="flex max-w-sm gap-2">
        <input name="name" placeholder="New category" aria-label="New category" required className={control} />
        <Button type="submit" variant="outline">Add</Button>
      </ActionForm>
      <div className="grid gap-3 xl:grid-cols-2">
        {events.map((e) => {
          const sold = e.ticketTypes.reduce((n, t) => n + t.sold, 0);
          const total = e.ticketTypes.reduce((n, t) => n + t.quantity, 0);
          return (
            <Link key={e.id} href={`/admin/events/${e.id}`}
              className={`${panel} space-y-3 p-5 transition hover:border-primary hover:shadow-md`}>
              <div className="flex items-start justify-between gap-3">
                <h2 className="text-lg font-bold">{e.title}</h2>
                <Badge status={e.status} />
              </div>
              <p className="text-sm text-muted-foreground">{formatDate(e.startsAt)} · {e.venue}</p>
              <progress value={sold} max={total || 1} aria-label="Tickets sold"
                className="h-2 w-full accent-primary" />
              <p className="text-sm font-semibold">{sold} of {total} sold</p>
            </Link>
          );
        })}
      </div>
      {!events.length && <p className={`${panel} p-8 text-center`}>No events yet. Add a category, then create one.</p>}
    </main>
  );
}
