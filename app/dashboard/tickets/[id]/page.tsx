import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { qrToken } from "@/lib/tickets";

export default async function Page({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireRole("CUSTOMER");
  const { id } = await params;
  const ticket = await getDb().ticket.findFirst({
    where: { id, userId: user.id },
    include: { event: true, ticketType: true },
  });
  if (!ticket) notFound();
  const qr =
    ticket.status === "VALID" && ticket.event.status !== "CANCELLED"
      ? await QRCode.toDataURL(qrToken(ticket.code), { width: 320, margin: 2 })
      : null;

  return (
    <main className="mx-auto max-w-sm space-y-4 p-6 text-center">
      <Link href="/dashboard/tickets" className="text-sm underline">
        All tickets
      </Link>
      <div className="space-y-2 rounded-3xl border bg-card p-6">
        <h1 className="text-2xl font-bold">{ticket.event.title}</h1>
        <p>{ticket.ticketType.name}</p>
        <p className="text-sm text-muted-foreground">
          {formatDate(ticket.event.startsAt)} · {ticket.event.venue}
        </p>
        <div className="border-t-2 border-dashed pt-4">
          {qr ? (
            <Image
              src={qr}
              alt="Ticket QR code"
              width={320}
              height={320}
              unoptimized
              className="mx-auto rounded-xl"
            />
          ) : (
            <p className="font-semibold text-destructive">
              This ticket can’t be used for entry.
            </p>
          )}
        </div>
        <p className="font-mono text-sm">{ticket.code}</p>
      </div>
      {qr && (
        <a
          href={`/dashboard/tickets/${ticket.id}/pdf`}
          className="font-semibold text-primary underline"
        >
          Download PDF
        </a>
      )}
    </main>
  );
}
