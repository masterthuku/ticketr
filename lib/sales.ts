import "server-only";
import { z } from "zod";
import { Prisma } from "./generated/prisma/client";

const text = z.string().trim().min(1).max(100).optional().catch(undefined);
const day = z.iso.date().optional().catch(undefined);
export const filterSchema = z.object({
  q: text,
  event: text,
  from: day,
  to: day,
  status: z
    .enum([
      "PENDING",
      "PAID",
      "FAILED",
      "ABANDONED",
      "EXPIRED",
      "PARTIALLY_REFUNDED",
      "REFUNDED",
    ])
    .optional()
    .catch(undefined),
  page: z.coerce.number().int().min(1).catch(1),
});
export type Filters = z.infer<typeof filterSchema>;

export const range = (f: Filters) => ({
  gte: f.from ? new Date(`${f.from}T00:00:00+03:00`) : undefined,
  lte: f.to ? new Date(`${f.to}T23:59:59.999+03:00`) : undefined,
});

export function orderWhere(f: Filters): Prisma.OrderWhereInput {
  const contains = { contains: f.q ?? "", mode: "insensitive" as const };
  return {
    eventId: f.event,
    status: f.status,
    createdAt: range(f),
    ...(f.q && {
      OR: [{ reference: contains }, { user: { email: contains } }],
    }),
  };
}

export const SOLD = ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] as const;
