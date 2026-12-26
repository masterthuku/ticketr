import { AuditTools, Pager } from "@/components/admin/audit-tools";
import { PageHeader, panel } from "@/components/admin/ui";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { Prisma } from "@/lib/generated/prisma/client";

const time = new Intl.DateTimeFormat("en-KE", {
  dateStyle: "medium",
  timeStyle: "medium",
  timeZone: "Africa/Nairobi",
});

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  await requireRole("ADMIN");
  const params = await searchParams;
  const q = (params.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);

  // Every word must match something, so "Jane Otieno" finds her scans.
  const where: Prisma.TicketValidationWhereInput = {
    AND: q
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => {
        const text = { contains: word, mode: "insensitive" as const };
        return {
          OR: [
            { validator: { email: text } },
            { validator: { profile: { is: { firstName: text } } } },
            { validator: { profile: { is: { lastName: text } } } },
            { ticket: { is: { code: text } } },
            { ticket: { is: { user: { email: text } } } },
            { event: { title: text } },
          ],
        };
      }),
  };

  const scans = await getDb().ticketValidation.findMany({
    where,
    include: {
      event: true,
      validator: { include: { profile: true } },
      ticket: { include: { user: true } },
    },
    orderBy: { createdAt: "desc" },
    skip: (page - 1) * 50,
    take: 51,
  });

  return (
    <main className="max-w-4xl space-y-6 p-4 sm:p-6">
      <PageHeader title="Audit log" note="Every ticket scan at the gates" />
      <AuditTools
        base="/admin/audit/scans"
        q={q}
        placeholder="Validator, ticket code, customer or event"
      />
      <div className={`${panel} divide-y`}>
        {scans.slice(0, 50).map((s) => {
          const name =
            `${s.validator.profile?.firstName ?? ""} ${s.validator.profile?.lastName ?? ""}`.trim();
          return (
            <div key={s.id} className="space-y-1 p-4 text-sm">
              <p className="flex flex-wrap justify-between gap-2 font-bold">
                <span className="font-mono">
                  {s.ticket?.code ?? "Unknown code"}
                </span>
                <span
                  className={
                    s.result === "VALID" ? "text-success" : "text-destructive"
                  }
                >
                  {s.result.replace("_", " ")}
                </span>
              </p>
              <p>
                Scanned by <strong>{name || s.validator.email}</strong> ·{" "}
                {time.format(s.createdAt)}
              </p>
              <p className="text-muted-foreground">
                {s.event.title}
                {s.ticket && ` · Holder: ${s.ticket.user.email}`}
              </p>
            </div>
          );
        })}
        {!scans.length && <p className="p-8 text-center">No scans found.</p>}
      </div>
      <Pager q={q} page={page} more={scans.length > 50} />
    </main>
  );
}
