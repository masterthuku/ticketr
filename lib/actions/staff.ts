"use server";
import { revalidatePath } from "next/cache";
import { clerkClient } from "@clerk/nextjs/server";
import { z } from "zod";
import type { ActionState } from "@/lib/actions/events";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

const log = (actorId: string, action: string, entityId: string) =>
  getDb().auditLog.create({
    data: { actorId, action, entity: "User", entityId },
  });

const nameSchema = z.object({
  firstName: z.string().trim().min(1, "Enter a first name").max(50),
  lastName: z.string().trim().min(1, "Enter a last name").max(50),
});

export async function createValidator(
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const admin = await requireRole("ADMIN");
  const input = nameSchema
    .extend({
      email: z.email().toLowerCase(),
      password: z.string().min(10, "Use 10+ characters"),
    })
    .safeParse(Object.fromEntries(form));
  if (!input.success) return { error: input.error.issues[0].message };
  const { email, password, firstName, lastName } = input.data;

  try {
    const clerk = await clerkClient();
    const account = await clerk.users.createUser({
      emailAddress: [email],
      password,
    });
    const user = await getDb().user.create({
      data: {
        clerkId: account.id,
        email,
        role: "VALIDATOR",
        profile: { create: { firstName, lastName } },
      },
    });
    await log(admin.id, "STAFF_CREATED", user.id);
  } catch (e) {
    console.error(e);
    return {
      error: "Could not create it. Use a new email and a strong password.",
    };
  }
  revalidatePath("/admin/staff");
  return { ok: "Validator created" };
}

export async function assign(
  validatorId: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const admin = await requireRole("ADMIN");
  const eventId = z.string().min(1).parse(form.get("eventId"));
  await getDb().user.findFirstOrThrow({
    where: { id: validatorId, role: "VALIDATOR" },
  });
  await getDb().validatorAssignment.upsert({
    where: { validatorId_eventId: { validatorId, eventId } },
    create: { validatorId, eventId },
    update: { revokedAt: null },
  });
  await log(admin.id, "VALIDATOR_ASSIGNED", validatorId);
  revalidatePath("/admin/staff");
  return { ok: "Assigned" };
}

export async function revoke(
  assignmentId: string,
  _: ActionState,
): Promise<ActionState> {
  const admin = await requireRole("ADMIN");
  const row = await getDb().validatorAssignment.update({
    where: { id: assignmentId },
    data: { revokedAt: new Date() },
  });
  await log(admin.id, "VALIDATOR_REVOKED", row.validatorId);
  revalidatePath("/admin/staff");
  return { ok: "Access revoked" };
}

export async function renameValidator(
  id: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const admin = await requireRole("ADMIN");
  const input = nameSchema.safeParse(Object.fromEntries(form));
  if (!input.success) return { error: input.error.issues[0].message };
  await getDb().user.update({
    where: { id, role: "VALIDATOR" },
    data: { profile: { upsert: { create: input.data, update: input.data } } },
  });
  await log(admin.id, "STAFF_RENAMED", id);
  revalidatePath("/admin/staff");
  return { ok: "Name saved" };
}
