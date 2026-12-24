export default function Loading() {
  return (
    <main
      aria-busy="true"
      className="mx-auto max-w-6xl space-y-4 p-4 motion-safe:animate-pulse"
    >
      <span className="sr-only">Loading</span>
      <div className="h-32 rounded-3xl bg-muted" />
      <div className="grid gap-4 sm:grid-cols-3">
        {[1, 2, 3].map((n) => (
          <div key={n} className="h-56 rounded-3xl bg-muted" />
        ))}
      </div>
    </main>
  );
}
