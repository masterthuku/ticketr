"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/actions/events";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

const limit = z
  .string()
  .transform((v) => (v ? Number(v) : null))
  .pipe(z.number().int().min(1).nullable());
const schema = z
  .object({
    code: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{3,20}$/, "Use 3 to 20 letters or numbers"),
    type: z.enum(["PERCENTAGE", "FIXED"]),
    value: z.coerce.number().positive(),
    eventId: z.string().transform((v) => v || null),
    minimumAmount: z
      .string()
      .transform((v) => (v ? Number(v) : null))
      .pipe(z.number().positive().nullable()),
    usageLimit: limit,
    perUserLimit: limit,
    expiresAt: z
      .string()
      .transform((v) => (v ? new Date(`${v}:00+03:00`) : null)),
  })
  .refine(
    (p) => p.type !== "PERCENTAGE" || p.value <= 99,
    "Percentage must be 99 or less",
  );

export async function createPromo(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const admin = await requireRole("ADMIN");
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    const promo = await getDb().promoCode.create({ data: parsed.data });
    await getDb().auditLog.create({
      data: {
        actorId: admin.id,
        action: "PROMO_CREATED",
        entity: "PromoCode",
        entityId: promo.id,
      },
    });
  } catch {
    return { error: "Could not save. That code may already exist." };
  }
  revalidatePath("/admin/promos");
  return { ok: "Promo code created" };
}

export async function togglePromo(
  id: string,
  active: boolean,
  _: ActionState,
): Promise<ActionState> {
  const admin = await requireRole("ADMIN");
  await getDb().promoCode.update({ where: { id }, data: { active } });
  await getDb().auditLog.create({
    data: {
      actorId: admin.id,
      action: active ? "PROMO_ENABLED" : "PROMO_DISABLED",
      entity: "PromoCode",
      entityId: id,
    },
  });
  revalidatePath("/admin/promos");
  return { ok: "Updated" };
}
