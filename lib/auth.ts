import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth, currentUser } from "@clerk/nextjs/server";
import { getDb } from "@/lib/db";
import { HOME_BY_ROLE, type Role } from "@/lib/roles";

export const getCurrentUser = cache(async () => {
  const { userId } = await auth();
  if (!userId) return null;

  const db = getDb();
  const existing = await db.user.findUnique({ where: { clerkId: userId } });
  if (existing) return existing;

  const clerk = await currentUser();
  const email = clerk?.primaryEmailAddress;
  if (!clerk || email?.verification?.status !== "verified") return null;

  // New accounts are always customers (schema default).
  return db.user.upsert({
    where: { clerkId: userId },
    update: {},
    create: {
      clerkId: userId,
      email: email.emailAddress.toLowerCase(),
      profile: { create: { firstName: clerk.firstName, lastName: clerk.lastName } },
    },
  });
});

/** Call in every protected page, server action and route handler. */
export async function requireRole(role: Role) {
  const { userId, redirectToSignIn } = await auth();
  if (!userId) return redirectToSignIn();

  const user = await getCurrentUser();
  if (!user || user.status !== "ACTIVE") redirect("/suspended");
  if (user.role !== role) redirect(HOME_BY_ROLE[user.role]);
  return user;
}