import "server-only";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";

const safe = (s: string) =>
  s.replace(/[^\x20-\x7E\xA0-\xFF]/g, " ").slice(0, 70);

/** Pass userId to limit access to that customer's own orders. */
export async function receiptResponse(orderId: string, userId?: string) {
  const order = await getDb().order.findFirst({
    where: {
      id: orderId,
      userId,
      status: { in: ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"] },
    },
    include: {
      user: true,
      event: true,
      items: { include: { ticketType: true } },
      payments: {
        where: { status: "SUCCESS" },
        include: { refunds: { where: { status: "COMPLETED" } } },
      },
    },
  });
  if (!order) return new Response("Not found", { status: 404 });
  const payment = order.payments[0];

  const lines = [
    `Receipt: ${order.reference}`,
    `Customer: ${order.user.email}`,
    `Event: ${order.event.title}`,
    `Paid: ${payment?.paidAt ? formatDate(payment.paidAt) : "-"} (${payment?.channel ?? "Paystack"})`,
    "",
    ...order.items.map(
      (i) =>
        `${i.quantity} x ${i.ticketType.name} at KES ${i.unitPrice.toFixed(2)}`,
    ),
    "",
    `Subtotal: KES ${order.subtotal.toFixed(2)}`,
    `Discount: KES ${order.discount.toFixed(2)}`,
    `Service fee: KES ${order.serviceFee.toFixed(2)}`,
    `Total paid: KES ${order.total.toFixed(2)}`,
    ...(payment?.refunds.map((r) => `Refunded: KES ${r.amount.toFixed(2)}`) ??
      []),
  ];

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  let page = pdf.addPage([420, 595]);
  let y = 545;
  page.drawText("Ticketr", { x: 36, y, size: 22, font });
  y -= 40;
  for (const line of lines) {
    if (y < 40) {
      page = pdf.addPage([420, 595]);
      y = 545;
    }
    page.drawText(safe(line), { x: 36, y, size: 11, font });
    y -= 20;
  }

  return new Response(Buffer.from(await pdf.save()), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="receipt-${order.reference}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
