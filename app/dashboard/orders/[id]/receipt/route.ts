import { requireRole } from "@/lib/auth";
import { receiptResponse } from "@/lib/receipt";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const user = await requireRole("CUSTOMER");
  return receiptResponse((await params).id, user.id);
}
