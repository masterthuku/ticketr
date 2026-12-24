import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, MapPin, UserRound } from "lucide-react";
import { TrackView } from "@/components/track-view";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/lib/auth";
import { availability, findEvents } from "@/lib/events";
import { formatDate } from "@/lib/format";
import { formatKes, toCents } from "@/lib/money";

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await requireRole("CUSTOMER");
  const [event] = await findEvents({ slug: (await params).slug }, 1);
  if (!event) notFound();

  const banner = event.images.find((i) => i.isBanner) ?? event.images[0];
  const status = availability(event);
  const open = status === "Available" || status === "Few left";
  const place = `${event.venue}, ${event.address}, ${event.city}`;

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-4">
      <TrackView id={event.id} />
      <div className="bg-sunset relative flex min-h-72 items-end overflow-hidden rounded-3xl">
        {banner && (
          <Image
            src={banner.url}
            alt=""
            fill
            unoptimized
            className="object-cover"
          />
        )}
        <div className="relative w-full bg-gradient-to-t from-black/85 to-transparent p-6 pt-24 text-white">
          <p className="font-semibold">{event.category.name}</p>
          <h1 className="text-4xl font-bold sm:text-5xl">{event.title}</h1>
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <ul className="space-y-3 rounded-3xl border bg-card p-5">
            <li className="flex gap-3">
              <CalendarDays aria-hidden className="size-5 text-primary" />
              {formatDate(event.startsAt)} to {formatDate(event.endsAt)}
            </li>
            <li className="flex gap-3">
              <MapPin aria-hidden className="size-5 shrink-0 text-primary" />
              <a
                target="_blank"
                rel="noreferrer"
                className="underline"
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}`}
              >
                {place}
              </a>
            </li>
            <li className="flex gap-3">
              <UserRound aria-hidden className="size-5 text-primary" />
              {event.organizer}
              {event.minimumAge ? ` · Ages ${event.minimumAge}+` : ""}
            </li>
          </ul>
          <p className="whitespace-pre-line leading-relaxed">
            {event.description}
          </p>
          {event.contactEmail && (
            <p>
              Questions?{" "}
              <a className="underline" href={`mailto:${event.contactEmail}`}>
                {event.contactEmail}
              </a>
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {event.images
              .filter((i) => i.id !== banner?.id)
              .map((i) => (
                <div
                  key={i.id}
                  className="relative aspect-video overflow-hidden rounded-2xl"
                >
                  <Image
                    src={i.url}
                    alt={event.title}
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </div>
              ))}
          </div>
          {[
            ["Terms", event.terms],
            ["Refund policy", event.refundPolicy],
          ].map(([title, body]) =>
            body ? (
              <details key={title} className="rounded-2xl border bg-card p-4">
                <summary className="cursor-pointer font-semibold">
                  {title}
                </summary>
                <p className="whitespace-pre-line pt-2 text-muted-foreground">
                  {body}
                </p>
              </details>
            ) : null,
          )}
        </div>

        <aside className="space-y-3 rounded-3xl border bg-card p-5 shadow-lg lg:sticky lg:top-24">
          <h2 className="text-xl font-bold">Tickets · {status}</h2>
          {event.ticketTypes.map((t) => (
            <div
              key={t.id}
              className="flex justify-between gap-3 border-t border-dashed pt-3"
            >
              <span>
                {t.name}
                {t.quantity - t.sold - t.reserved <= 0 && " (sold out)"}
              </span>
              <strong>{formatKes(toCents(t.price.toString()))}</strong>
            </div>
          ))}
          {open && (
            <Button asChild size="lg" className="w-full">
              <Link href={`/checkout/${event.id}`}>Buy tickets</Link>
            </Button>
          )}
        </aside>
      </div>
    </main>
  );
}
