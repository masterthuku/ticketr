"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/actions/events";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

const schema = z.object({
  topic: z.enum(["GENERAL", "TICKET", "PAYMENT", "REFUND"]),
  orderId: z
    .string()
    .max(40)
    .transform((v) => v || null),
  subject: z.string().trim().min(3, "Add a subject").max(120),
  message: z.string().trim().min(10, "Tell us a little more").max(3000),
});

export async function createRequest(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const user = await requireRole("CUSTOMER");
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const db = getDb();
  const { orderId } = parsed.data;

  if (
    orderId &&
    !(await db.order.findFirst({ where: { id: orderId, userId: user.id } }))
  )
    return { error: "Order not found" };
  const today = await db.supportRequest.count({
    where: {
      userId: user.id,
      createdAt: { gt: new Date(Date.now() - 86_400_000) },
    },
  });
  if (today >= 5)
    return { error: "You’ve reached today’s limit. Try again tomorrow." };

  await db.supportRequest.create({ data: { ...parsed.data, userId: user.id } });
  revalidatePath("/dashboard/support");
  return { ok: "Request sent" };
}

export async function setRequestStatus(
  id: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const admin = await requireRole("ADMIN");
  const status = z
    .enum(["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"])
    .parse(form.get("status"));
  const db = getDb();
  await db.$transaction([
    db.supportRequest.update({ where: { id }, data: { status } }),
    db.auditLog.create({
      data: {
        actorId: admin.id,
        action: `SUPPORT_${status}`,
        entity: "SupportRequest",
        entityId: id,
      },
    }),
  ]);
  revalidatePath("/admin/support");
  return { ok: "Status updated" };
}
