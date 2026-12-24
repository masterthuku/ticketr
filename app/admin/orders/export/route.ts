import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { filterSchema, orderWhere } from "@/lib/sales";

// The leading quote stops spreadsheet programs running a cell as a formula.
const cell = (v: unknown) => {
  const s = String(v ?? "");
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export async function GET(req: Request) {
  await requireRole("ADMIN");
  const f = filterSchema.parse(Object.fromEntries(new URL(req.url).searchParams));
  const orders = await getDb().order.findMany({
    where: orderWhere(f),
    include: { user: { include: { profile: true } }, event: true, payments: true, items: { include: { ticketType: true } } },
    orderBy: { createdAt: "desc" },
    take: 5000,
  });
  const rows = orders.flatMap((o) => o.items.map((i) => [
    o.id, `${o.user.profile?.firstName ?? ""} ${o.user.profile?.lastName ?? ""}`.trim(), o.user.email,
    o.event.title, i.ticketType.name, i.quantity, i.unitPrice, o.total, o.reference,
    o.payments[0]?.channel, o.payments[0]?.status, o.status, o.createdAt.toISOString(),
  ]));
  const header = ["Order ID", "Name", "Email", "Event", "Ticket", "Quantity", "Unit price", "Order total",
    "Reference", "Method", "Payment status", "Order status", "Date (UTC)"];
  return new Response([header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n"), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="sales.csv"' },
  });
}