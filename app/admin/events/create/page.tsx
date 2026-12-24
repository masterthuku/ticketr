import { EventForm } from "@/components/event-form";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

export default async function Page() {
  await requireRole("ADMIN");
  const categories = await getDb().eventCategory.findMany({ orderBy: { name: "asc" } });
  return (
    <main className="max-w-4xl space-y-6 p-6">
      <h1 className="text-3xl font-bold">Create event</h1>
      <EventForm categories={categories} />
    </main>
  );
}