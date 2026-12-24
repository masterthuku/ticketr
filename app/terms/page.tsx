import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Page() {
  const settings = await getDb().platformSettings.findFirst();
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-6">
      <h1 className="text-3xl font-bold">Terms of service</h1>
      <p className="whitespace-pre-line">{settings?.terms ?? "Not published yet."}</p>
    </main>
  );
}