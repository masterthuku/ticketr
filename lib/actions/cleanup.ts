"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import type { ActionState } from "@/lib/actions/events";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

async function removeFiles(urls: string[]) {
  const paths = urls.flatMap((u) => u.split("/object/public/events/")[1] ?? []);
  if (!paths.length) return;
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  const { error } = await createClient(
    SUPABASE_URL!,
    SUPABASE_SERVICE_ROLE_KEY!,
  )
    .storage.from("events")
    .remove(paths);
  if (error) console.error(error);
}

export async function deleteImage(
  id: string,
  _: ActionState,
): Promise<ActionState> {
  const admin = await requireRole("ADMIN");
  const db = getDb();
  const image = await db.eventImage.delete({ where: { id } });
  await db.auditLog.create({
    data: {
      actorId: admin.id,
      action: "EVENT_IMAGE_DELETED",
      entity: "Event",
      entityId: image.eventId,
    },
  });
  await removeFiles([image.url]);
  revalidatePath(`/admin/events/${image.eventId}`);
  return { ok: "Image deleted" };
}

export async function deleteEvent(
  id: string,
  _: ActionState,
): Promise<ActionState> {
  const admin = await requireRole("ADMIN");
  const db = getDb();
  const event = await db.event.findUnique({
    where: { id },
    include: {
      images: true,
      _count: {
        select: { orders: true, ticketValidations: true, promoCodes: true },
      },
    },
  });
  if (!event) return { error: "Event not found" };
  const { orders, ticketValidations, promoCodes } = event._count;
  if (orders || ticketValidations || promoCodes)
    return {
      error: "This event has history or promo codes. Archive it instead.",
    };

  try {
    await db.$transaction([
      db.validatorAssignment.deleteMany({ where: { eventId: id } }),
      db.ticketType.deleteMany({ where: { eventId: id } }),
      db.event.delete({ where: { id } }),
      db.auditLog.create({
        data: {
          actorId: admin.id,
          action: "EVENT_DELETED",
          entity: "Event",
          entityId: id,
          metadata: { title: event.title },
        },
      }),
    ]);
  } catch (e) {
    console.error(e);
    return {
      error: "Could not delete. Someone may have just placed an order.",
    };
  }
  await removeFiles(event.images.map((i) => i.url));
  revalidatePath("/admin/events");
  redirect("/admin/events");
}
