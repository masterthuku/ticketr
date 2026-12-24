"use server";
import { z } from "zod";

import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { hashToken } from "@/lib/tickets";
import { ValidationResult } from "../generated/prisma/enums";

export type Scan = { result: ValidationResult | "BLOCKED"; detail: string };
const schema = z.object({ eventId: z.string().min(1).max(40), value: z.string().trim().min(1).max(100) });

export async function validateTicket(eventId: string, value: string): Promise<Scan> {
  const user = await requireRole("VALIDATOR");
  const input = schema.safeParse({ eventId, value });
  if (!input.success) return { result: "INVALID", detail: "Unreadable code" };
  const db = getDb();

  const assigned = await db.validatorAssignment.findFirst({
    where: { validatorId: user.id, eventId, revokedAt: null },
  });
  if (!assigned) return { result: "BLOCKED", detail: "You’re not assigned to this event" };

  const recent = await db.ticketValidation.count({
    where: { validatorId: user.id, createdAt: { gt: new Date(Date.now() - 60_000) } },
  });
  if (recent >= 90) return { result: "BLOCKED", detail: "Too many scans. Wait a minute." };

  const code = input.data.value;
  const where = /^[a-f0-9]{64}$/.test(code) ? { qrTokenHash: hashToken(code) } : { code: code.toUpperCase() };

  return db.$transaction(async (tx) => {
    const ticket = await tx.ticket.findUnique({ where, include: { event: true, ticketType: true } });
    let result: ValidationResult = "INVALID";

    if (ticket && ticket.eventId !== eventId) result = "WRONG_EVENT";
    else if (ticket?.event.status === "CANCELLED") result = "CANCELLED";
    else if (ticket) {
      // Only one scan can change VALID to USED.
      const redeemed = await tx.ticket.updateMany({
        where: { id: ticket.id, status: "VALID" }, data: { status: "USED", usedAt: new Date() },
      });
      if (redeemed.count) result = "VALID";
      else {
        const now = await tx.ticket.findUniqueOrThrow({ where: { id: ticket.id } });
        result = now.status === "USED" ? "ALREADY_USED" : now.status === "REFUNDED" ? "REFUNDED" : "CANCELLED";
      }
    }

    await tx.ticketValidation.create({ data: { ticketId: ticket?.id, eventId, validatorId: user.id, result } });
    const detail = ticket && result !== "WRONG_EVENT" ? `${ticket.ticketType.name} · ${ticket.code}` : "";
    return { result, detail };
  });
}