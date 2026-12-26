import ExcelJS from "exceljs";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { filterSchema, orderWhere } from "@/lib/sales";

const cell = (v: unknown) => {
  const s = String(v ?? "");
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export async function GET(req: Request) {
  await requireRole("ADMIN");
  const params = Object.fromEntries(new URL(req.url).searchParams);
  const orders = await getDb().order.findMany({
    where: orderWhere(filterSchema.parse(params)),
    include: {
      user: true,
      event: true,
      payments: true,
      items: { include: { ticketType: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 5000,
  });

  const header = [
    "Reference",
    "Email",
    "Event",
    "Ticket",
    "Quantity",
    "Unit price",
    "Order total",
    "Method",
    "Payment status",
    "Order status",
    "Date (UTC)",
  ];
  const rows = orders.flatMap((o) =>
    o.items.map((i) => [
      o.reference,
      o.user.email,
      o.event.title,
      i.ticketType.name,
      i.quantity,
      Number(i.unitPrice),
      Number(o.total),
      o.payments[0]?.channel ?? "",
      o.payments[0]?.status ?? "",
      o.status,
      o.createdAt.toISOString(),
    ]),
  );

  if (params.format === "xlsx") {
    const book = new ExcelJS.Workbook();
    const sheet = book.addWorksheet("Sales");
    sheet.addRow(header).font = { bold: true };
    sheet.addRows(rows);
    sheet.columns.forEach((c) => (c.width = 20));
    return new Response(Buffer.from(await book.xlsx.writeBuffer()), {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": 'attachment; filename="sales.xlsx"',
      },
    });
  }

  return new Response(
    [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n"),
    {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="sales.csv"',
      },
    },
  );
}
