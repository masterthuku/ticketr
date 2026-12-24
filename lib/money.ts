/** Money is handled as integer cents in code and Decimal(12,2) in the database. */
export function toCents(amount: string): number {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(amount.trim());
  if (!match) throw new Error(`Invalid amount: ${amount}`);
  const cents = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  if (!Number.isSafeInteger(cents)) throw new Error("Amount too large");
  return cents;
}

const kes = new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" });

export function formatKes(cents: number): string {
  return kes.format(cents / 100);
}