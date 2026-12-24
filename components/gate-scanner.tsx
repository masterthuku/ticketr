"use client";
import { useRef, useState } from "react";
import { Scanner } from "@yudiel/react-qr-scanner";
import { control } from "@/components/field";
import { Button } from "@/components/ui/button";
import { validateTicket, type Scan } from "@/lib/actions/validate";

const color = (r: Scan["result"]) =>
  r === "VALID"
    ? "bg-green-700"
    : r === "ALREADY_USED" || r === "WRONG_EVENT"
      ? "bg-amber-700"
      : "bg-red-700";

export function GateScanner({
  events,
}: {
  events: { id: string; title: string }[];
}) {
  const [eventId, setEventId] = useState(events[0].id);
  const [scan, setScan] = useState<Scan | null>(null);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  async function check(value: string) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      setScan(await validateTicket(eventId, value));
    } catch {
      setScan({
        result: "BLOCKED",
        detail: "No response. Check the connection and scan again.",
      });
    }
    setBusy(false);
  }

  function next() {
    lock.current = false;
    setScan(null);
  }

  return (
    <div className="space-y-4">
      <select
        value={eventId}
        onChange={(e) => setEventId(e.target.value)}
        aria-label="Event"
        className={control}
      >
        {events.map((e) => (
          <option key={e.id} value={e.id}>
            {e.title}
          </option>
        ))}
      </select>
      <div className="overflow-hidden rounded-3xl">
        <Scanner
          formats={["qr_code"]}
          paused={busy || !!scan}
          onScan={(codes) => codes[0] && check(codes[0].rawValue)}
          onError={() =>
            setScan({
              result: "BLOCKED",
              detail: "Camera unavailable. Allow access or type the code.",
            })
          }
        />
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          check(String(new FormData(e.currentTarget).get("code")));
          e.currentTarget.reset();
        }}
      >
        <input
          name="code"
          required
          placeholder="TKR-…"
          aria-label="Ticket code"
          className={control}
        />
        <Button type="submit" disabled={busy}>
          Check
        </Button>
      </form>
      {scan && (
        <button
          onClick={next}
          role="alert"
          className={`${color(scan.result)} fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 p-6 text-white`}
        >
          <span
            aria-hidden
            className="grid size-36 place-items-center rounded-full bg-white/20 text-8xl font-bold"
          >
            {scan.result === "VALID"
              ? "✓"
              : scan.result === "ALREADY_USED" || scan.result === "WRONG_EVENT"
                ? "!"
                : "✕"}
          </span>
          <span className="font-display text-5xl font-bold">
            {scan.result.replace("_", " ")}
          </span>
          <span className="text-xl">{scan.detail}</span>
          <span className="rounded-full bg-white px-6 py-3 font-bold text-black">
            Scan next ticket
          </span>
        </button>
      )}
    </div>
  );
}
