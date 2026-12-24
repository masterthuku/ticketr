import "server-only";

export class PaystackError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(`Paystack: ${message}`);
  }
}

async function call<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(`https://api.paystack.co${path}`, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  const json = await res.json();
  if (!res.ok || !json.status)
    throw new PaystackError(res.status, json.message);
  return json.data as T;
}

export const initialize = (body: {
  email: string;
  amount: number;
  currency: string;
  reference: string;
  callback_url: string;
}) => call<{ authorization_url: string }>("/transaction/initialize", body);

export const verify = (reference: string) =>
  call<{
    status: string;
    amount: number;
    currency: string;
    channel: string;
    paid_at: string | null;
  }>(`/transaction/verify/${encodeURIComponent(reference)}`);

export const createRefund = (body: {
  transaction: string;
  amount: number;
  reference: string;
}) => call<{ status: string }>("/refund", body);

export const findRefunds = (reference: string) =>
  call<{ reference?: string; status: string }[]>(
    `/refund?reference=${encodeURIComponent(reference)}`,
  );
