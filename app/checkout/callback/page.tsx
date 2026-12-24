import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { fulfil } from "@/lib/checkout";
import { getDb } from "@/lib/db";

export default async function Page({ searchParams }: { searchParams: Promise<{ reference?: string }> }) {
  const user = await requireRole("CUSTOMER");
  const { reference } = await searchParams;
  if (!reference) notFound();
  const where = { reference, userId: user.id };
  if (!(await getDb().order.findFirst({ where }))) notFound();

  await fulfil(reference).catch(console.error);
  const order = await getDb().order.findFirstOrThrow({ where });

  const message =
    order.status === "PAID" ? "Payment received. Your order is confirmed."
    : order.status === "FAILED" ? "You paid, but the tickets sold out. You’re due a refund."
    : "We haven’t confirmed your payment yet. Refresh this page shortly before paying again.";

  return (
    <main className="mx-auto max-w-xl space-y-4 p-6 text-center">
      <h1 className="text-3xl font-bold">{message}</h1>
      <p className="text-muted-foreground">Reference: {reference}</p>
      <Link href="/dashboard" className="underline">Back to dashboard</Link>
    </main>
  );
}