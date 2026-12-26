import "server-only";
import { PDFDocument, StandardFonts } from "pdf-lib";
import QRCode from "qrcode";
import { formatDate } from "@/lib/format";
import { qrToken } from "@/lib/tickets";

export type PrintableTicket = {
  code: string;
  event: { title: string; venue: string; startsAt: Date };
  ticketType: { name: string };
};

const safe = (s: string) => s.replace(/[^\x20-\x7E\xA0-\xFF]/g, " ").slice(0, 45);

export async function ticketPdf(ticket: PrintableTicket) {
  const pdf = await PDFDocument.create();
  // Fixed dates keep retried emails identical.
  pdf.setCreationDate(new Date(0));
  pdf.setModificationDate(new Date(0));
  const page = pdf.addPage([360, 520]);
  const font = await pdf.embedFont(StandardFonts.HelveticaBold);

  const lines = [ticket.event.title, ticket.ticketType.name, formatDate(ticket.event.startsAt), ticket.event.venue];
  lines.forEach((line, i) => page.drawText(safe(line), { x: 30, y: 470 - i * 26, size: i ? 12 : 16, font }));

  const png = await QRCode.toDataURL(qrToken(ticket.code), { width: 600, margin: 2 });
  page.drawImage(await pdf.embedPng(png), { x: 40, y: 60, width: 280, height: 280 });
  page.drawText(ticket.code, { x: 90, y: 36, size: 11, font });

  return Buffer.from(await pdf.save());
}