export type BillplzEnvMode = 'sandbox' | 'production';

export interface CreateBillParams {
  collectionId: string;
  apiKey: string;
  envMode: BillplzEnvMode;
  amountSen: number;
  name: string;
  email: string | null;
  mobile: string | null;
  description: string;
  callbackUrl: string;
  redirectUrl: string;
  reference1Label?: string;
  reference1?: string;
}

export interface BillplzBillResponse {
  id: string;
  collection_id: string;
  paid: boolean;
  state: string;
  amount: number;
  paid_amount: number;
  url: string;
  paid_at: string | null;
}

const BILLPLZ_TIMEOUT_MS = 10_000;

export function getBillplzEnvMode(raw: string | undefined): BillplzEnvMode {
  return raw?.trim().toLowerCase() === 'production' ? 'production' : 'sandbox';
}

export function getBillplzBaseUrl(envMode: string | undefined): string {
  return getBillplzEnvMode(envMode) === 'production'
    ? 'https://www.billplz.com/api/v3'
    : 'https://www.billplz-sandbox.com/api/v3';
}

export function parseBillplzTimestampToUtcIso(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Handle Billplz format: "YYYY-MM-DD HH:mm:ss +0800"
  const billplzMatch = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(?:\.(\d+))?\s*([+-])(\d{2}):?(\d{2})$/.exec(
    trimmed,
  );
  if (billplzMatch) {
    const [, datePart, timePart, frac, sign, tzH, tzM] = billplzMatch;
    const iso = `${datePart}T${timePart}${frac ? `.${frac}` : ''}${sign}${tzH}:${tzM}`;
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function buildCallbackSignatureSource(params: Record<string, string>): string {
  const keys = Object.keys(params)
    .filter((k) => k !== 'x_signature')
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

  return keys.map((k) => `${k}${params[k] ?? ''}`).join('|');
}

export function buildRedirectSignatureSource(params: {
  id: string;
  paid_at: string;
  paid: string;
}): string {
  return `billplzid${params.id}|billplzpaid_at${params.paid_at}|billplzpaid${params.paid}`;
}

export async function computeHmacSha256Hex(message: string, secret: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function constantTimeHexEqual(a: string, b: string): boolean {
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  if (normA.length === 0 || normA.length !== normB.length) return false;
  let diff = 0;
  for (let i = 0; i < normA.length; i++) {
    diff |= normA.charCodeAt(i) ^ normB.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyCallbackSignature(
  params: Record<string, string>,
  xSignatureKey: string,
): Promise<boolean> {
  if (!xSignatureKey || !params.x_signature) return false;
  const source = buildCallbackSignatureSource(params);
  const expected = await computeHmacSha256Hex(source, xSignatureKey);
  return constantTimeHexEqual(expected, params.x_signature);
}

export async function verifyRedirectSignature(
  params: { id: string; paid_at: string; paid: string; x_signature: string },
  xSignatureKey: string,
): Promise<boolean> {
  if (!xSignatureKey || !params.id || !params.paid || !params.x_signature) return false;
  const source = buildRedirectSignatureSource({
    id: params.id,
    paid_at: params.paid_at ?? '',
    paid: params.paid,
  });
  const expected = await computeHmacSha256Hex(source, xSignatureKey);
  return constantTimeHexEqual(expected, params.x_signature);
}

function buildBasicAuthHeader(apiKey: string): string {
  return `Basic ${btoa(`${apiKey}:`)}`;
}

export async function createBillplzBill(
  params: CreateBillParams,
  fetchImpl: typeof fetch = fetch,
): Promise<BillplzBillResponse> {
  const body = new URLSearchParams();
  body.set('collection_id', params.collectionId);
  body.set('amount', String(params.amountSen));
  body.set('name', params.name);
  if (params.email) body.set('email', params.email);
  if (params.mobile) body.set('mobile', params.mobile);
  body.set('description', params.description.slice(0, 200));
  body.set('callback_url', params.callbackUrl);
  body.set('redirect_url', params.redirectUrl);
  if (params.reference1Label && params.reference1) {
    body.set('reference_1_label', params.reference1Label.slice(0, 20));
    body.set('reference_1', params.reference1.slice(0, 120));
  }

  const endpoint = `${getBillplzBaseUrl(params.envMode)}/bills`;
  const response = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      Authorization: buildBasicAuthHeader(params.apiKey),
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: body.toString(),
    signal: AbortSignal.timeout(BILLPLZ_TIMEOUT_MS),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Billplz create bill failed (HTTP ${response.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await response.json()) as BillplzBillResponse;
  if (!data?.id || !data?.url) {
    throw new Error('Billplz returned incomplete bill payload');
  }
  return data;
}

export async function fetchBillplzBill(
  billId: string,
  apiKey: string,
  envMode: BillplzEnvMode,
  fetchImpl: typeof fetch = fetch,
): Promise<BillplzBillResponse> {
  const safeId = encodeURIComponent(billId.trim());
  const endpoint = `${getBillplzBaseUrl(envMode)}/bills/${safeId}`;
  const response = await fetchImpl(endpoint, {
    method: 'GET',
    headers: {
      Authorization: buildBasicAuthHeader(apiKey),
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(BILLPLZ_TIMEOUT_MS),
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Billplz fetch bill failed (HTTP ${response.status}): ${errText.slice(0, 200)}`);
  }

  return (await response.json()) as BillplzBillResponse;
}
