import Image from "next/image";
import Link from "next/link";
import {
  availability,
  startingPrice,
  type EventWithDetails,
} from "@/lib/events";
import { formatDate } from "@/lib/format";
import { formatKes } from "@/lib/money";

export function EventCard({ event }: { event: EventWithDetails }) {
  const banner = event.images.find((i) => i.isBanner) ?? event.images[0];
  return (
    <Link
      href={`/events/${event.slug}`}
      className="group overflow-hidden rounded-3xl border bg-card shadow-sm transition hover:shadow-xl motion-safe:hover:-translate-y-1"
    >
      <div className="bg-sunset relative aspect-video">
        {banner && (
          <Image
            src={banner.url}
            alt=""
            fill
            unoptimized
            className="object-cover"
          />
        )}
        <span className="absolute top-3 left-3 rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">
          {event.category.name}
        </span>
      </div>
      <div className="space-y-1 p-5">
        <p className="text-sm font-semibold text-primary">
          {formatDate(event.startsAt)}
        </p>
        <h3 className="text-xl font-bold group-hover:text-primary">
          {event.title}
        </h3>
        <p className="text-sm text-muted-foreground">
          {event.venue}, {event.city}
        </p>
        <div className="mt-3 flex items-center justify-between border-t border-dashed pt-3">
          <strong>From {formatKes(startingPrice(event))}</strong>
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">
            {availability(event)}
          </span>
        </div>
      </div>
    </Link>
  );
}
