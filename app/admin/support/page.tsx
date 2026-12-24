import { ActionForm } from "@/components/action-form";
import { PageHeader } from "@/components/admin/ui";
import { control } from "@/components/field";
import { Button } from "@/components/ui/button";
import { setRequestStatus } from "@/lib/actions/support";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";

export default async function Page() {
  await requireRole("ADMIN");
  const requests = await getDb().supportRequest.findMany({
    include: { user: true, order: true },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    take: 100,
  });

  return (
    <main className="max-w-3xl space-y-4 p-6">
      <PageHeader
        title="Support requests"
        note="Customer questions and complaints"
      />
      {!requests.length && <p>No requests yet.</p>}
      {requests.map((r) => (
        <div key={r.id} className="space-y-2 rounded-2xl border bg-card p-4">
          <p className="font-semibold">
            {r.topic} · {r.subject}
          </p>
          <p className="text-sm text-muted-foreground">
            {r.user.email} · {formatDate(r.createdAt)}{" "}
            {r.order && `· ${r.order.reference}`}
          </p>
          <p className="whitespace-pre-line">{r.message}</p>
          <a
            href={`mailto:${r.user.email}?subject=${encodeURIComponent(`Re: ${r.subject}`)}`}
            className="text-primary underline"
          >
            Reply by email
          </a>
          <ActionForm
            action={setRequestStatus.bind(null, r.id)}
            className="flex gap-2"
          >
            <select
              name="status"
              defaultValue={r.status}
              aria-label="Status"
              className={`${control} max-w-48`}
            >
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="RESOLVED">Resolved</option>
              <option value="CLOSED">Closed</option>
            </select>
            <Button type="submit" variant="outline">
              Update
            </Button>
          </ActionForm>
        </div>
      ))}
    </main>
  );
}
