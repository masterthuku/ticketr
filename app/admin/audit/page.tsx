import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/admin/ui";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requireRole("ADMIN");
  const page = Math.max(1, Math.floor(Number((await searchParams).page)) || 1);
  const logs = await getDb().auditLog.findMany({
    include: { actor: true },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * 50,
    take: 51,
  });
  return (
    <main className="space-y-2 p-6">
      <PageHeader title="Audit log" note="Who changed what, and when" />
      {logs.slice(0, 50).map((l) => (
        <p key={l.id} className="rounded-xl border bg-card p-3 text-sm">
          {formatDate(l.createdAt)} · <strong>{l.action}</strong> ·{" "}
          {l.actor?.email ?? "System"} · {l.entity} {l.entityId}
        </p>
      ))}
      <nav className="flex gap-4 underline">
        {page > 1 && <Link href={`?page=${page - 1}`}>Newer</Link>}
        {logs.length > 50 && <Link href={`?page=${page + 1}`}>Older</Link>}
      </nav>
    </main>
  );
}
