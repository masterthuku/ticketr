import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ticketPdf } from "@/lib/ticket-pdf";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireRole("CUSTOMER");
  const { id } = await params;
  const ticket = await getDb().ticket.findFirst({
    where: {
      id,
      userId: user.id,
      status: "VALID",
      event: { status: { not: "CANCELLED" } },
    },
    include: { event: true, ticketType: true },
  });
  if (!ticket) return new Response("Not found", { status: 404 });

  return new Response(await ticketPdf(ticket), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${ticket.code}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
