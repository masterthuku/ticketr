import { PDFDocument, StandardFonts } from "pdf-lib";
import { z } from "zod";
import { requireRole } from "@/lib/auth";
import {
  buildReport,
  REPORTS,
  type ReportKey,
  type Table,
} from "@/lib/reports";

const schema = z.object({
  type: z.enum(Object.keys(REPORTS) as [ReportKey, ...ReportKey[]]),
  from: z.iso.date(),
  to: z.iso.date(),
  format: z.enum(["csv", "pdf"]),
});

const cell = (v: unknown) => {
  const s = String(v);
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

async function toPdf(title: string, { head, rows }: Table) {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const width = 780 / head.length;
  let page = pdf.addPage([842, 595]);
  let y = 560;
  const fit = (v: unknown) => {
    let s = String(v).replace(/[^\x20-\x7E\xA0-\xFF]/g, " ");
    while (s && font.widthOfTextAtSize(s, 8) > width - 6) s = s.slice(0, -1);
    return s;
  };
  const line = (values: unknown[]) => {
    if (y < 30) {
      page = pdf.addPage([842, 595]);
      y = 560;
    }
    values.forEach((v, i) =>
      page.drawText(fit(v), { x: 30 + i * width, y, size: 8, font }),
    );
    y -= 14;
  };
  page.drawText(title, { x: 30, y, size: 14, font });
  y -= 28;
  line(head);
  rows.forEach(line);
  return Buffer.from(await pdf.save());
}

export async function GET(req: Request) {
  await requireRole("ADMIN");
  const input = schema.safeParse(
    Object.fromEntries(new URL(req.url).searchParams),
  );
  if (!input.success)
    return new Response("Choose a report and dates", { status: 400 });
  const { type, from, to, format } = input.data;
  const table = await buildReport(type, from, to);
  const body =
    format === "pdf"
      ? await toPdf(`${REPORTS[type]}: ${from} to ${to}`, table)
      : [table.head, ...table.rows]
          .map((r) => r.map(cell).join(","))
          .join("\r\n");

  return new Response(body, {
    headers: {
      "Content-Type":
        format === "pdf" ? "application/pdf" : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${type}-${from}-${to}.${format}"`,
    },
  });
}
