import { cookies } from "next/headers";
import Link from "next/link";
import { UserButton } from "@clerk/nextjs";
import { z } from "zod";
import { EventCard } from "@/components/event-card";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  findEvents,
  findEventsByPrice,
  type EventWithDetails,
} from "@/lib/events";

const text = z.string().trim().min(1).max(80).optional().catch(undefined);
const schema = z.object({
  q: text,
  category: text,
  city: text,
  from: z.iso.date().optional().catch(undefined),
  max: z.coerce.number().positive().optional().catch(undefined),
  sort: z.enum(["soonest", "price-low", "price-high"]).catch("soonest"),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});
const SIZE = 12;
const field = "h-10 rounded-lg border bg-card px-3 text-sm";

function Section({
  title,
  events,
}: {
  title: string;
  events: EventWithDetails[];
}) {
  if (!events.length) return null;
  return (
    <section className="space-y-3">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((e) => (
          <EventCard key={e.id} event={e} />
        ))}
      </div>
    </section>
  );
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireRole("CUSTOMER");
  const f = schema.parse(await searchParams);
  const where = {
    ...(f.q && { title: { contains: f.q, mode: "insensitive" as const } }),
    ...(f.category && { categoryId: f.category }),
    ...(f.city && { city: { equals: f.city, mode: "insensitive" as const } }),
    ...(f.from && { startsAt: { gte: new Date(`${f.from}T00:00:00+03:00`) } }),
    ...(f.max && {
      AND: { ticketTypes: { some: { active: true, price: { lte: f.max } } } },
    }),
  };
  const skip = (f.page - 1) * SIZE;
  const recent = (await cookies()).get("recent")?.value.split(".") ?? [];

  const [results, categories, featured, viewed, recommended] =
    await Promise.all([
      f.sort === "soonest"
        ? findEvents(where, SIZE + 1, skip)
        : findEventsByPrice(
            where,
            f.sort === "price-low" ? "asc" : "desc",
            SIZE + 1,
            skip,
          ),
      getDb().eventCategory.findMany({ orderBy: { name: "asc" } }),
      findEvents({ featured: true }, 3),
      findEvents({ id: { in: recent.slice(0, 3) } }, 3),
      findEvents(
        {
          category: {
            events: {
              some: { orders: { some: { userId: user.id, status: "PAID" } } },
            },
          },
        },
        3,
      ),
    ]);

  const link = (page: number) => {
    const params = new URLSearchParams();
    Object.entries({ ...f, page }).forEach(
      ([k, v]) => v && params.set(k, String(v)),
    );
    return `/dashboard?${params}`;
  };

  return (
    <main className="mx-auto max-w-6xl space-y-8 p-4 sm:p-6">
      <section className="bg-sunset rounded-3xl p-8 text-white sm:p-12">
        <h1 className="text-4xl font-bold sm:text-5xl">
          What&apos;s your next plan?
        </h1>
        <p className="mt-2 text-white/90">
          Find an event and get your tickets.
        </p>
      </section>

      <form className="grid gap-2 sm:grid-cols-3 lg:grid-cols-7">
        <input
          name="q"
          defaultValue={f.q}
          placeholder="Search events"
          aria-label="Search events"
          className={field}
        />
        <select
          name="category"
          defaultValue={f.category ?? ""}
          aria-label="Category"
          className={field}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          name="city"
          defaultValue={f.city}
          placeholder="City"
          aria-label="City"
          className={field}
        />
        <input
          name="from"
          type="date"
          defaultValue={f.from}
          aria-label="From date"
          className={field}
        />
        <input
          name="max"
          type="number"
          min="1"
          defaultValue={f.max}
          placeholder="Max KES"
          aria-label="Maximum price"
          className={field}
        />
        <select
          name="sort"
          defaultValue={f.sort}
          aria-label="Sort"
          className={field}
        >
          <option value="soonest">Soonest</option>
          <option value="price-low">Price: low to high</option>
          <option value="price-high">Price: high to low</option>
        </select>
        <Button type="submit">Apply filters</Button>
      </form>

      <Section title="Featured" events={featured} />
      <Section title="Upcoming events" events={results.slice(0, SIZE)} />
      {!results.length && (
        <p className="text-muted-foreground">
          No events match.{" "}
          <Link href="/dashboard" className="underline">
            Clear filters
          </Link>
        </p>
      )}
      <nav className="flex gap-4 text-sm underline">
        {f.page > 1 && <Link href={link(f.page - 1)}>Previous</Link>}
        {results.length > SIZE && <Link href={link(f.page + 1)}>Next</Link>}
      </nav>
      <Section title="Recommended for you" events={recommended} />
      <Section title="Recently viewed" events={viewed} />
    </main>
  );
}
