import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { control } from "@/components/field";
import { Button } from "@/components/ui/button";
import { pay } from "@/lib/actions/checkout";
import { requireRole } from "@/lib/auth";
import { CheckoutError, quote, releaseExpired } from "@/lib/checkout";
import { findEvents } from "@/lib/events";
import { formatKes, toCents } from "@/lib/money";
import { allow } from "@/lib/rate-limit";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await requireRole("CUSTOMER");
  const { eventId } = await params;
  const chosen = await searchParams;
  if (chosen.code && !(await allow(`promo:${user.id}`, 10, 600))) delete chosen.code;
  await releaseExpired();
  const [event] = await findEvents({ id: eventId }, 1);
  if (!event) notFound();

  let summary: Awaited<ReturnType<typeof quote>> | undefined;
  let error = "";
  if (Object.keys(chosen).length) {
    try {
      summary = await quote(eventId, (k) => chosen[k]);
    } catch (e) {
      if (!(e instanceof CheckoutError)) throw e;
      error = e.message;
    }
  }

  return (
    <main className="mx-auto max-w-xl space-y-5 p-4">
      <div>
        <Link href={`/events/${event.slug}`} className="text-sm underline">
          Back to event
        </Link>
        <h1 className="text-3xl font-bold">{event.title}</h1>
      </div>
      <form className="space-y-4 rounded-3xl border bg-card p-5 shadow-sm">
        <h2 className="text-lg font-bold">1. Choose your tickets</h2>
        {event.ticketTypes.map((t) => {
          const max = Math.max(
            0,
            Math.min(t.maxPerOrder, t.quantity - t.sold - t.reserved),
          );
          return (
            <label
              key={t.id}
              className="flex items-center justify-between gap-4"
            >
              <span>
                <strong className="block">{t.name}</strong>
                <span className="text-sm text-muted-foreground">
                  {formatKes(toCents(t.price.toString()))}
                  {!max && " · Sold out"}
                </span>
              </span>
              <input
                type="number"
                name={`q_${t.id}`}
                min={0}
                max={max}
                disabled={!max}
                defaultValue={chosen[`q_${t.id}`] ?? 0}
                className={`${control} max-w-20`}
              />
            </label>
          );
        })}
        <input
          name="code"
          defaultValue={chosen.code}
          placeholder="Promo code"
          aria-label="Promo code"
          className={control}
        />
        <Button type="submit" variant="outline" className="w-full">
          Update total
        </Button>
        {error && (
          <p role="alert" className="text-destructive">
            {error}
          </p>
        )}
      </form>

      {summary && (
        <ActionForm
          action={pay.bind(null, eventId)}
          className="space-y-3 rounded-3xl border-2 border-primary bg-card p-5"
        >
          <h2 className="text-lg font-bold">2. Review and pay</h2>
          <input type="hidden" name="code" value={summary.promo?.code ?? ""} />
          {summary.items.map((i) => (
            <p key={i.id} className="flex justify-between">
              <span>
                {i.quantity} × {i.name}
              </span>
              <span>{formatKes(i.price * i.quantity)}</span>
              <input type="hidden" name={`q_${i.id}`} value={i.quantity} />
            </p>
          ))}
          {summary.discount > 0 && (
            <p className="flex justify-between text-success">
              <span>Discount</span>
              <span>-{formatKes(summary.discount)}</span>
            </p>
          )}
          <p className="flex justify-between">
            <span>Service fee</span>
            <span>{formatKes(summary.fee)}</span>
          </p>
          <p className="flex justify-between border-t border-dashed pt-3 text-2xl font-bold">
            <span>Total</span>
            <span>{formatKes(summary.total)}</span>
          </p>
          <Button type="submit" size="lg" className="w-full">
            Pay with Paystack
          </Button>
        </ActionForm>
      )}
    </main>
  );
}
