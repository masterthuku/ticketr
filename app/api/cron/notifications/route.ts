import { releaseExpired } from "@/lib/checkout";
import { getDb } from "@/lib/db";
import { runNotifications } from "@/lib/notify";

export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`)
    return new Response("Unauthorized", { status: 401 });
  await releaseExpired();
  await getDb().rateLimit.deleteMany({ where: { resetAt: { lt: new Date() } } });
  return Response.json({ processed: await runNotifications() });
}
