"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/actions/events";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

const text = z
  .string()
  .trim()
  .max(20000)
  .transform((v) => v || null);
const schema = z.object({
  platformName: z.string().trim().min(2).max(40),
  feePercent: z.coerce.number().min(0).max(30),
  feeFixed: z.coerce.number().min(0).max(10000),
  supportEmail: z.union([z.email(), z.literal("")]).transform((v) => v || null),
  terms: text,
  privacyPolicy: text,
  refundPolicy: text,
});

export async function saveSettings(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const admin = await requireRole("ADMIN");
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const data = { ...parsed.data, customerPaysFee: form.has("customerPaysFee") };
  const db = getDb();
  const current = await db.platformSettings.findFirst();
  const saved = current
    ? await db.platformSettings.update({ where: { id: current.id }, data })
    : await db.platformSettings.create({ data: { id: "default", ...data } });
  await db.auditLog.create({
    data: {
      actorId: admin.id,
      action: "SETTINGS_UPDATED",
      entity: "PlatformSettings",
      entityId: saved.id,
      metadata: {
        feePercent: data.feePercent,
        feeFixed: data.feeFixed,
        customerPaysFee: data.customerPaysFee,
      },
    },
  });
  revalidatePath("/", "layout");
  return { ok: "Settings saved" };
}
