"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/actions/events";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  approveRefund,
  RefundError,
  requestRefund,
  syncRefund,
} from "@/lib/refunds";
import { allow } from "../rate-limit";

async function run(
  work: () => Promise<unknown>,
  ok: string,
): Promise<ActionState> {
  try {
    await work();
    return { ok };
  } catch (e) {
    console.error(e);
    return {
      error:
        e instanceof RefundError
          ? e.message
          : "Something went wrong. Check the status.",
    };
  } finally {
    revalidatePath("/admin/refunds");
  }
}

export async function askRefund(
  orderId: string,
  _: ActionState,
  form: FormData,
) {
  const user = await requireRole("CUSTOMER");
  if (!(await allow(`refund:${user.id}`, 5, 3600)))
    return { error: "Too many requests. Try again later." };
  const reason = z
    .string()
    .trim()
    .min(5)
    .max(500)
    .safeParse(form.get("reason"));
  if (!reason.success) return { error: "Give a short reason" };
  return run(
    () =>
      requestRefund(
        user.id,
        orderId,
        form.getAll("ticket").map(String),
        reason.data,
      ),
    "Request sent",
  );
}

export async function reviewRefund(
  id: string,
  decision: "approve" | "reject" | "sync",
  _: ActionState,
) {
  const admin = await requireRole("ADMIN");
  return run(async () => {
    if (decision === "approve") await approveRefund(id, admin.id);
    else if (decision === "sync") await syncRefund(id);
    else {
      const db = getDb();
      await db.$transaction([
        db.refund.update({
          where: { id, status: "REQUESTED" },
          data: { status: "REJECTED", reviewedById: admin.id },
        }),
        db.auditLog.create({
          data: {
            actorId: admin.id,
            action: "REFUND_REJECTED",
            entity: "Refund",
            entityId: id,
          },
        }),
      ]);
    }
  }, "Refund updated");
}
