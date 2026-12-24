import { requireRole } from "@/lib/auth";
import { receiptResponse } from "@/lib/receipt";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  await requireRole("ADMIN");
  return receiptResponse((await params).id);
}