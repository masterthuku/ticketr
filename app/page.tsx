import Link from "next/link";
import { QrCode, ShieldCheck, Smartphone, Ticket } from "lucide-react";
import { Button } from "@/components/ui/button";
import { findEvents } from "@/lib/events";
import { formatDate } from "@/lib/format";
import { getDb } from "@/lib/db";
import { SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

const steps = [
  {
    icon: Smartphone,
    title: "Create an account",
    body: "Sign up and verify your email.",
  },
  {
    icon: Ticket,
    title: "Choose your event",
    body: "Pick a ticket and see the price in shillings.",
  },
  {
    icon: QrCode,
    title: "Show your code",
    body: "Each ticket gets its own QR code for the gate.",
  },
  {
    icon: ShieldCheck,
    title: "Stay protected",
    body: "Paystack handles payments, and each code admits once.",
  },
];
const faqs = [
  ["Do I need an account?", "Yes. You need one to see events and buy tickets."],
  [
    "Can I get a refund?",
    "It depends on the event’s refund policy, shown on its page.",
  ],
  [
    "Can I buy for friends?",
    "Yes, within the event’s limit. Every ticket has its own code.",
  ],
];

export default async function Page() {
  const [featured] = await findEvents({ featured: true }, 1);
  const settings = await getDb().platformSettings.findFirst();
  return (
    <main>
      <section className="bg-sunset text-white">
        <div className="mx-auto max-w-5xl px-4 py-6">
          <header className="flex items-center justify-between">
            <strong className="font-display text-2xl">Ticketr</strong>
            <Link
              href="/sign-in"
              className="rounded-full border border-white/40 px-4 py-2 text-sm font-semibold"
            >
              Sign in
            </Link>
          </header>
          <div className="grid items-center gap-10 py-16 md:grid-cols-[3fr_2fr]">
            <div className="space-y-6">
              <h1 className="text-5xl font-bold sm:text-7xl">
                Make plans worth showing up for.
              </h1>
              <p className="text-lg text-white/90">
                Event tickets for Kenya, priced in shillings and kept on your
                phone.
              </p>
              <Button asChild size="lg" variant="accent">
                <Link href="/sign-up">Sign up free</Link>
              </Button>
            </div>
            <div
              aria-hidden
              className="mx-auto w-64 rotate-3 rounded-3xl bg-white p-6 text-[#2b1220] shadow-2xl"
            >
              <p className="font-display text-2xl font-bold">Admit one</p>
              <p className="text-sm">Your next night out</p>
              <div className="mt-4 grid place-items-center border-t-2 border-dashed border-[#f5ddd5] pt-4">
                <QrCode className="size-32" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-5xl space-y-20 px-4 py-16">
        {featured && (
          <section className="rounded-3xl bg-accent p-8 text-accent-foreground">
            <p className="font-semibold">Featured event</p>
            <h2 className="text-3xl font-bold">{featured.title}</h2>
            <p className="pb-4">
              {formatDate(featured.startsAt)} · {featured.city}
            </p>
            <Button asChild>
              <Link href="/sign-up">Sign up to see tickets</Link>
            </Button>
          </section>
        )}

        <section className="space-y-6">
          <h2 className="text-3xl font-bold">How it works</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {steps.map(({ icon: Icon, title, body }) => (
              <div key={title} className="rounded-3xl border bg-card p-6">
                <Icon
                  aria-hidden
                  className="mb-3 size-10 rounded-xl bg-muted p-2 text-primary"
                />
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="text-muted-foreground">{body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="text-3xl font-bold">Questions</h2>
          {faqs.map(([q, a]) => (
            <details key={q} className="rounded-2xl border bg-card p-4">
              <summary className="cursor-pointer font-semibold">{q}</summary>
              <p className="pt-2 text-muted-foreground">{a}</p>
            </details>
          ))}
        </section>

        <footer className="flex flex-wrap gap-4 border-t pt-6 text-sm">
          <Link href="/terms">Terms of service</Link>
          <Link href="/privacy">Privacy policy</Link>
          {settings?.supportEmail && (
            <a href={`mailto:${settings.supportEmail}`}>
              {settings.supportEmail}
            </a>
          )}
          {SITE.phone && <a href={`tel:${SITE.phone}`}>{SITE.phone}</a>}
          {SITE.socials
            .filter(([, url]) => url)
            .map(([name, url]) => (
              <a key={name} href={url} target="_blank" rel="noreferrer">
                {name}
              </a>
            ))}
        </footer>
      </div>
    </main>
  );
}
