import { cn } from "@/lib/utils";

export function PageHeader({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl font-bold">{title}</h1>
        {note && <p className="text-muted-foreground">{note}</p>}
      </div>
      {children}
    </header>
  );
}

const tones: Record<string, string> = {
  PAID: "text-success", PUBLISHED: "text-success", COMPLETED: "text-success",
  ACTIVE: "text-success", RESOLVED: "text-success",
  PENDING: "text-warning", SCHEDULED: "text-warning", PARTIALLY_REFUNDED: "text-warning",
  REQUESTED: "text-warning", PROCESSING: "text-warning", OPEN: "text-warning", IN_PROGRESS: "text-warning",
  VALID: "text-success", SUCCESS: "text-success", ABANDONED: "text-warning",
  FAILED: "text-destructive", CANCELLED: "text-destructive", REFUNDED: "text-destructive",
  REJECTED: "text-destructive", SUSPENDED: "text-destructive",
};

export function Badge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-block rounded-full bg-muted px-2.5 py-1 text-xs font-bold whitespace-nowrap",
        tones[status] ?? "text-muted-foreground",
      )}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}

export const panel = "rounded-2xl border bg-card shadow-sm";
