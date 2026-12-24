
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { GateScanner } from "@/components/gate-scanner";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

export default async function Page() {
  const user = await requireRole("VALIDATOR");

  // Calculate the date once on the server
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - 1);

  const rows = await getDb().validatorAssignment.findMany({
    where: {
      validatorId: user.id,
      revokedAt: null,
      event: {
        endsAt: {
          gt: cutoffDate,
        },
      },
    },
    include: {
      event: {
        select: {
          id: true,
          title: true,
        },
      },
    },
  });

  return (
    <main className="mx-auto max-w-md space-y-4 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Gate scanner</h1>
        <Link href="/validate/history" className="underline">
          History
        </Link>
        <UserButton />
      </header>

      {rows.length ? (
        <GateScanner events={rows.map((r) => r.event)} />
      ) : (
        <p>No events assigned to you.</p>
      )}
    </main>
  );
}
