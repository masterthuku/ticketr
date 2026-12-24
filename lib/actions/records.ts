"use server";
import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/actions/events";
import { requireRole } from "@/lib/auth";
import { fulfil } from "@/lib/checkout";
import { getDb } from "@/lib/db";

export async function cancelTicket(
  id: string,
  _: ActionState,
): Promise<ActionState> {
  const admin = await requireRole("ADMIN");
  const done = await getDb().$transaction(async (tx) => {
    const changed = await tx.ticket.updateMany({
      where: { id, status: "VALID" },
      data: { status: "CANCELLED" },
    });
    if (changed.count)
      await tx.auditLog.create({
        data: {
          actorId: admin.id,
          action: "TICKET_CANCELLED",
          entity: "Ticket",
          entityId: id,
        },
      });
    return changed.count;
  });
  revalidatePath("/admin/tickets");
  return done
    ? { ok: "Ticket cancelled" }
    : { error: "Only unused, valid tickets can be cancelled" };
}

export async function reconcile(
  reference: string,
  _: ActionState,
): Promise<ActionState> {
  await requireRole("ADMIN");
  try {
    await fulfil(reference);
  } catch (e) {
    console.error(e);
    return { error: "Paystack couldn’t confirm this payment" };
  }
  const payment = await getDb().payment.findUnique({ where: { reference } });
  revalidatePath("/admin/payments");
  return { ok: `Payment status: ${payment?.status ?? "not found"}` };
}
