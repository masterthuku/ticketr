"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { eventSchema, ticketTypeSchema } from "@/lib/validation";
import { Prisma } from "../generated/prisma/client";

export type ActionState = { error?: string; ok?: string };

const audit = (tx: Prisma.TransactionClient, actorId: string, action: string, entityId: string,
  metadata?: Prisma.InputJsonValue) =>
  tx.auditLog.create({ data: { actorId, action, entity: "Event", entityId, metadata } });

const fail = (e: unknown): ActionState => {
  if (e instanceof z.ZodError) return { error: e.issues[0].message };
  console.error(e);
  return { error: "Could not save. Check for duplicates or a quantity below tickets already sold." };
};

const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export async function saveEvent(id: string | null, _: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireRole("ADMIN");
  let createdId: string | undefined;
  try {
    const data = { ...eventSchema.parse(Object.fromEntries(form)), featured: form.has("featured") };
    await getDb().$transaction(async (tx) => {
      const event = id
        ? await tx.event.update({ where: { id }, data })
        : await tx.event.create({ data: { ...data, slug: `${slugify(data.title)}-${randomUUID().slice(0, 6)}` } });
      if (!id) createdId = event.id;
      await audit(tx, user.id, id ? "EVENT_UPDATED" : "EVENT_CREATED", event.id);
    });
  } catch (e) {
    return fail(e);
  }
  if (createdId) redirect(`/admin/events/${createdId}`);
  revalidatePath("/admin/events", "layout");
  return { ok: "Event saved" };
}

export async function saveTicketType(eventId: string, id: string | null, _: ActionState,
  form: FormData): Promise<ActionState> {
  const user = await requireRole("ADMIN");
  try {
    const data = { ...ticketTypeSchema.parse(Object.fromEntries(form)), active: form.has("active") };
    await getDb().$transaction(async (tx) => {
      if (id) await tx.ticketType.update({ where: { id, eventId }, data });
      else await tx.ticketType.create({ data: { ...data, eventId } });
      await audit(tx, user.id, "TICKET_TYPE_SAVED", eventId, {
        name: data.name, price: data.price, quantity: data.quantity,
      });
    });
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/admin/events/${eventId}`);
  return { ok: "Ticket type saved" };
}

export async function changeStatus(id: string, _: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireRole("ADMIN");
  try {
    const status = z.enum(["DRAFT", "SCHEDULED", "PUBLISHED", "CANCELLED", "ARCHIVED"]).parse(form.get("status"));
    const publishAt = status === "SCHEDULED" ? new Date(`${form.get("publishAt")}:00+03:00`) : null;
    if (publishAt && !(publishAt > new Date())) return { error: "Choose a future publish time" };

    const event = await getDb().event.findUniqueOrThrow({
      where: { id }, include: { _count: { select: { ticketTypes: { where: { active: true } } } } },
    });
    if (event.status === "CANCELLED" && status !== "ARCHIVED")
      return { error: "A cancelled event can only be archived" };
    if ((status === "PUBLISHED" || status === "SCHEDULED") && !event._count.ticketTypes)
      return { error: "Add an active ticket type first" };

    await getDb().$transaction(async (tx) => {
      // Matching on the old status stops two admins overwriting each other.
      await tx.event.update({ where: { id, status: event.status }, data: { status, publishAt } });
      await audit(tx, user.id, `EVENT_${status}`, id);
    });
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/admin/events", "layout");
  return { ok: "Status updated" };
}

export async function addCategory(_: ActionState, form: FormData): Promise<ActionState> {
  await requireRole("ADMIN");
  try {
    const name = z.string().trim().min(2).max(40).parse(form.get("name"));
    await getDb().eventCategory.create({ data: { name, slug: slugify(name) } });
  } catch (e) {
    return fail(e);
  }
  revalidatePath("/admin/events", "layout");
  return { ok: "Category added" };
}

export async function uploadImage(eventId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireRole("ADMIN");
  const file = form.get("image");
  if (!(file instanceof File) || !file.size || file.size > 3_000_000)
    return { error: "Choose an image under 3 MB" };

  const bytes = Buffer.from(await file.arrayBuffer());
  const hex = bytes.subarray(0, 4).toString("hex");
  const ext = hex.startsWith("ffd8ff") ? "jpg" : hex === "89504e47" ? "png" : null;
  if (!ext) return { error: "Only JPG and PNG images are allowed" };

  try {
    const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
    const bucket = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!).storage.from("events");
    const path = `${eventId}/${randomUUID()}.${ext}`;
    const { error } = await bucket.upload(path, bytes, { contentType: ext === "jpg" ? "image/jpeg" : "image/png" });
    if (error) throw error;

    await getDb().$transaction(async (tx) => {
      const isBanner = form.has("isBanner");
      if (isBanner) await tx.eventImage.updateMany({ where: { eventId }, data: { isBanner: false } });
      await tx.eventImage.create({
        data: { eventId, isBanner, url: bucket.getPublicUrl(path).data.publicUrl },
      });
      await audit(tx, user.id, "EVENT_IMAGE_ADDED", eventId);
    });
  } catch (e) {
    return fail(e);
  }
  revalidatePath(`/admin/events/${eventId}`);
  return { ok: "Image uploaded" };
}