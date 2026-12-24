import { createHmac, timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { fulfil } from "@/lib/checkout";
import { getDb } from "@/lib/db";
import { runNotifications } from "@/lib/notify";
import { syncRefund } from "@/lib/refunds";

export async function POST(req: Request) {
  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) return new Response("Not configured", { status: 500 });

  const raw = await req.text();
  const expected = Buffer.from(
    createHmac("sha512", secret).update(raw).digest("hex"),
  );
  const received = Buffer.from(req.headers.get("x-paystack-signature") ?? "");
  if (
    expected.length !== received.length ||
    !timingSafeEqual(expected, received)
  )
    return new Response("Invalid signature", { status: 401 });

  const event = JSON.parse(raw);

  // An error returns 500, so Paystack sends the event again.
  if (event.event === "charge.success") await fulfil(event.data.reference);

  if (String(event.event).startsWith("refund.")) {
    const pending = await getDb().refund.findMany({
      where: {
        status: "PROCESSING",
        payment: { reference: event.data.transaction_reference },
      },
    });
    for (const refund of pending) await syncRefund(refund.id);
  }

  after(() => runNotifications().catch(console.error));
  return new Response("OK");
}
