import "server-only";

import { getDb } from "@/lib/db";
import { toCents } from "@/lib/money";
import { Prisma } from "./generated/prisma/client";

const include = {
  category: true,
  images: { orderBy: { position: "asc" } },
  ticketTypes: { where: { active: true }, orderBy: { price: "asc" } },
} satisfies Prisma.EventInclude;

export type EventWithDetails = Prisma.EventGetPayload<{ include: typeof include }>;

export function visibleWhere(): Prisma.EventWhereInput {
  const now = new Date();
  return {
    endsAt: { gt: now },
    ticketTypes: { some: { active: true } },
    OR: [{ status: "PUBLISHED" }, { status: "SCHEDULED", publishAt: { lte: now } }],
  };
}

export function findEvents(where: Prisma.EventWhereInput, take = 12, skip = 0,
  orderBy: Prisma.EventOrderByWithRelationInput = { startsAt: "asc" }) {
  return getDb().event.findMany({
    where: { AND: [visibleWhere(), where] },
    include, orderBy, take, skip,
  });
}

export async function findEventsByPrice(where: Prisma.EventWhereInput,
  direction: "asc" | "desc", take: number, skip: number) {
  const rows = await getDb().ticketType.groupBy({
    by: ["eventId"],
    where: { active: true, event: { AND: [visibleWhere(), where] } },
    _min: { price: true },
    orderBy: [{ _min: { price: direction } }, { eventId: "asc" }],
    take, skip,
  });
  const ids = rows.map((r) => r.eventId);
  const events = await findEvents({ id: { in: ids } }, take);
  return events.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
}

export const startingPrice = (event: EventWithDetails) =>
  toCents(event.ticketTypes[0].price.toString());

export function availability(event: EventWithDetails) {
  const now = new Date();
  if (now < event.salesOpenAt) return "Sales not open";
  if (now > event.salesCloseAt) return "Sales closed";
  const left = event.ticketTypes.reduce((n, t) => n + t.quantity - t.sold - t.reserved, 0);
  const total = event.ticketTypes.reduce((n, t) => n + t.quantity, 0);
  if (left <= 0) return "Sold out";
  return left <= total * 0.1 ? "Few left" : "Available";
}