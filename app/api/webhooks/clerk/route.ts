import type { NextRequest } from "next/server";
import { verifyWebhook } from "@clerk/nextjs/webhooks";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  let event;
  try {
    event = await verifyWebhook(req);
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }

  if (event.type === "user.updated") {
    const { id, email_addresses, primary_email_address_id } = event.data;
    const primary = email_addresses.find((e) => e.id === primary_email_address_id);
    if (primary?.verification?.status === "verified") {
      await getDb().user.updateMany({
        where: { clerkId: id },
        data: { email: primary.email_address.toLowerCase() },
      });
    }
  }

  // Keep the row for financial history, but free the email address.
  if (event.type === "user.deleted" && event.data.id) {
    await getDb().user.updateMany({
      where: { clerkId: event.data.id },
      data: { status: "DELETED", email: `deleted+${event.data.id}@invalid` },
    });
  }
  return new Response("OK");
}