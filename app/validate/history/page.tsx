import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";

export default async function Page() {
  const user = await requireRole("VALIDATOR");
  const where = { validatorId: user.id };
  const [stats, rows] = await Promise.all([
    getDb().ticketValidation.groupBy({ by: ["result"], where, _count: true }),
    getDb().ticketValidation.findMany({
      where,
      include: { ticket: true, event: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);
  return (
    <main className="mx-auto max-w-md space-y-3 p-4">
      <Link href="/validate" className="underline">
        Back to scanner
      </Link>
      <h1 className="text-2xl font-bold">Scan history</h1>
      <p className="text-sm">
        {stats.map((s) => `${s.result}: ${s._count}`).join(" · ")}
      </p>
      {rows.map((r) => (
        <p key={r.id} className="rounded-xl border bg-card p-3 text-sm">
          <strong>{r.result}</strong> · {r.ticket?.code ?? "unknown"} ·{" "}
          {r.event.title} · {formatDate(r.createdAt)}
        </p>
      ))}
    </main>
  );
}
