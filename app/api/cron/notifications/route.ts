import { releaseExpired } from "@/lib/checkout";
import { runNotifications } from "@/lib/notify";

export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return new Response("Unauthorized", { status: 401 });
  await releaseExpired();
  return Response.json({ processed: await runNotifications() });
}
