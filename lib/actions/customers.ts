"use server";
import { revalidatePath } from "next/cache";
import type { ActionState } from "@/lib/actions/events";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function setStatus(
  id: string,
  status: "ACTIVE" | "SUSPENDED",
  _: ActionState,
): Promise<ActionState> {
  const admin = await requireRole("ADMIN");
  if (status !== "ACTIVE" && status !== "SUSPENDED")
    return { error: "Invalid status" };
  await getDb().$transaction(async (tx) => {
    await tx.user.update({
      where: { id, role: "CUSTOMER", status: { not: "DELETED" } },
      data: { status },
    });
    await tx.auditLog.create({
      data: {
        actorId: admin.id,
        action: `CUSTOMER_${status}`,
        entity: "User",
        entityId: id,
      },
    });
  });
  revalidatePath("/admin/customers");
  return { ok: "Customer updated" };
}
