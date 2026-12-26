import { AuditTools, Pager } from "@/components/admin/audit-tools";
import { PageHeader, panel } from "@/components/admin/ui";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  await requireRole("ADMIN");
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);
  const text = { contains: q, mode: "insensitive" as const };

  const logs = await getDb().auditLog.findMany({
    where: q
      ? {
          OR: [
            { action: { ...text, contains: q.replaceAll(" ", "_") } },
            { entity: text },
            { entityId: text },
            { actor: { is: { email: text } } },
          ],
        }
      : {},
    include: { actor: true },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * 50,
    take: 51,
  });

  return (
    <main className="max-w-4xl space-y-6 p-4 sm:p-6">
      <PageHeader title="Audit log" note="Who changed what, and when" />
      <AuditTools
        base="/admin/audit"
        q={q}
        placeholder="Action, admin email or record ID"
      />
      <div className={`${panel} divide-y`}>
        {logs.slice(0, 50).map((l) => (
          <div key={l.id} className="space-y-1 p-4 text-sm">
            <p className="font-bold">{l.action.replaceAll("_", " ")}</p>
            <p>
              {l.actor?.email ?? "System"} · {formatDate(l.createdAt)}
            </p>
            <p className="break-all text-muted-foreground">
              {l.entity} {l.entityId}
            </p>
          </div>
        ))}
        {!logs.length && <p className="p-8 text-center">Nothing found.</p>}
      </div>
      <Pager q={q} page={page} more={logs.length > 50} />
    </main>
  );
}
