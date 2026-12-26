import Link from "next/link";
import { control } from "@/components/field";
import { Button } from "@/components/ui/button";

export function AuditTools({
  base,
  q,
  placeholder,
}: {
  base: string;
  q: string;
  placeholder: string;
}) {
  const tabs = [
    ["/admin/audit", "Admin actions"],
    ["/admin/audit/scans", "Ticket scans"],
  ];
  return (
    <div className="space-y-4">
      <nav className="flex gap-2">
        {tabs.map(([href, label]) => (
          <Button
            key={href}
            asChild
            variant={href === base ? "default" : "outline"}
          >
            <Link href={href}>{label}</Link>
          </Button>
        ))}
      </nav>
      <form action={base} className="flex max-w-xl gap-3">
        <input
          key={q}
          name="q"
          type="search"
          defaultValue={q}
          placeholder={placeholder}
          aria-label="Search"
          className={control}
        />
        <Button type="submit">Search</Button>
      </form>
    </div>
  );
}

export function Pager({
  q,
  page,
  more,
}: {
  q: string;
  page: number;
  more: boolean;
}) {
  const href = (p: number) => `?${new URLSearchParams({ q, page: String(p) })}`;
  return (
    <nav className="flex gap-4 underline">
      {page > 1 && <Link href={href(page - 1)}>Newer</Link>}
      {more && <Link href={href(page + 1)}>Older</Link>}
    </nav>
  );
}
