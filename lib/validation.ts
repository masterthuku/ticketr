import { z } from "zod";

const text = (max = 200) => z.string().trim().min(1).max(max);
const optional = (max = 5000) => z.string().trim().max(max).transform((v) => v || null);
const toDate = (v: string) => new Date(`${v}:00+03:00`);
const date = z.string().min(1).transform(toDate).pipe(z.date());
const optionalDate = z.string().transform((v) => (v ? toDate(v) : null)).pipe(z.date().nullable());
const count = z.coerce.number().int().min(1).max(100000);

export const eventSchema = z
  .object({
    title: text(120), description: text(5000), organizer: text(), venue: text(),
    address: text(), city: text(80), categoryId: text(),
    contactEmail: optional(200), terms: optional(), refundPolicy: optional(),
    refundDeadline: optionalDate,
    minimumAge: z.string().transform((v) => (v ? Number(v) : null))
      .pipe(z.number().int().min(0).max(99).nullable()),
    startsAt: date, endsAt: date, salesOpenAt: date, salesCloseAt: date,
    maxPerOrder: count,
  })
  .refine((e) => e.endsAt > e.startsAt, "The event must end after it starts")
  .refine((e) => e.salesCloseAt > e.salesOpenAt, "Sales must close after they open")
  .refine((e) => e.salesCloseAt <= e.endsAt, "Sales must close before the event ends");

export const ticketTypeSchema = z
  .object({
    name: text(60), description: optional(300),
    price: z.string().regex(/^\d{1,7}(\.\d{1,2})?$/, "Enter a valid price")
      .refine((v) => Number(v) > 0, "Price must be above zero"),
    quantity: count, maxPerOrder: count,
    salesStartAt: optionalDate, salesEndAt: optionalDate,
  })
  .refine((t) => !t.salesStartAt || !t.salesEndAt || t.salesEndAt > t.salesStartAt,
    "Ticket sales must end after they start");