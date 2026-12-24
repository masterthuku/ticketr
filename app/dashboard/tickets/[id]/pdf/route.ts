import { PDFDocument, StandardFonts } from "pdf-lib";
import QRCode from "qrcode";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { qrToken } from "@/lib/tickets";

// The built-in PDF font cannot draw emoji and some other characters.
const safe = (s: string) => s.replace(/[^\x20-\x7E\xA0-\xFF]/g, " ").slice(0, 45);

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("CUSTOMER");
  const { id } = await params;
  const ticket = await getDb().ticket.findFirst({
    where: { id, userId: user.id, status: "VALID", event: { status: { not: "CANCELLED" } } },
    include: { event: true, ticketType: true },
  });
  if (!ticket) return new Response("Not found", { status: 404 });

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([360, 520]);
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);
  const lines = [ticket.event.title, ticket.ticketType.name, formatDate(ticket.event.startsAt), ticket.event.venue];
  lines.forEach((line, i) => page.drawText(safe(line), { x: 30, y: 470 - i * 26, size: i ? 12 : 16, font }));

  const png = await QRCode.toDataURL(qrToken(ticket.code), { width: 600, margin: 2 });
  page.drawImage(await pdf.embedPng(png), { x: 40, y: 60, width: 280, height: 280 });
  page.drawText(ticket.code, { x: 90, y: 36, size: 11, font });

  return new Response(Buffer.from(await pdf.save()), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${ticket.code}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}