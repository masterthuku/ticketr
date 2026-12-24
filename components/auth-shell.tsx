import Link from "next/link";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh md:grid-cols-2">
      <section className="bg-sunset flex flex-col justify-between gap-6 p-8 text-white">
        <Link href="/" className="font-display text-2xl font-bold">
          Ticketr
        </Link>
        <h1 className="text-4xl font-bold md:text-6xl">
          Your next night out starts here.
        </h1>
        <p className="text-white/85">
          Events across Kenya, priced in shillings.
        </p>
      </section>
      <div className="grid place-items-center p-4">{children}</div>
    </main>
  );
}
