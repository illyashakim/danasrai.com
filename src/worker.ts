import type { Env } from './env.d.ts';
import {
  DEFAULT_CAMPAIGN_CONFIG,
  isAllowedGoogleRedirectUrl,
  isAllowedGoogleSheetUrl,
  parseAndSanitizeConfigCsv,
  parseCampaignConfigFromMap,
  type CampaignConfig,
} from './lib/config.ts';
import {
  EMPTY_TRACKING_CONFIG,
  loadD1SiteConfigMap,
  loadD1TrackingConfigAuthoritative,
  recordFunnelEventD1,
  resolveCampaignAttribution,
  sanitizeAttribution,
  validateTrackingPublicConfig,
  type DanasraiFunnelEvent,
  type TrackingPublicConfig,
} from './lib/marketing.ts';
import { validateDonationInput } from './lib/validation.ts';
import {
  createBillplzBill,
  fetchBillplzBill,
  getBillplzEnvMode,
  parseBillplzTimestampToUtcIso,
  verifyCallbackSignature,
  verifyRedirectSignature,
} from './lib/billplz.ts';
import {
  createPendingDonation,
  getDonationByBillId,
  getLiveDonationStats,
  logDonationToGas,
  markDonationFailed,
  markDonationPaidIdempotent,
  type PublicSupporter,
} from './lib/donations-repo.ts';

export interface StatsApiResponse {
  source: 'd1' | 'sheet' | 'fallback';
  collected_rm: number;
  target_rm: number;
  progress_pct: number;
  remaining_rm: number;
  physical_progress_pct: number;
  billplz_delta_rm: number;
  manual_delta_rm: number;
  billplz_donor_count: number;
  lot_price_rm: number;
  fpx_tip_rm: number;
  urgency_text: string;
  banner_active: boolean;
  banner_text: string;
  last_updated_label: string;
  supporters: PublicSupporter[];
  tracking: TrackingPublicConfig;
}

export interface ReceiptApiResponse {
  bill_id: string;
  status: 'paid' | 'failed' | 'pending';
  donation_rm: number;
  fee_tip_rm: number;
  total_rm: number;
  donor_name: string;
  niat_type: 'self' | 'arwah_parent';
  niat_name: string | null;
  paid_at: string | null;
  ads_conversion_send_to: string | null;
  tracking: TrackingPublicConfig;
}

const MAX_CSV_BYTES = 64 * 1024;
const MAX_DONATE_JSON_BYTES = 8 * 1024;
const MAX_TRACK_JSON_BYTES = 2 * 1024;
const FETCH_TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 3;
const SHEET_EDGE_CACHE_TTL = 1800;
const STATS_EDGE_CACHE_TTL = 60;
const D1_STATS_EDGE_CACHE_TTL = 15;
const ALLOWED_TRACK_EVENTS = new Set<DanasraiFunnelEvent>([
  'page_view',
  'select_amount',
  'begin_checkout',
  'manual_intent',
]);
const SHEET_CACHE_KEY_URL = 'https://infaq.danasrai.com/__internal/sheet-config';
const STATS_CACHE_KEY_URL = 'https://infaq.danasrai.com/api/stats';

const API_SECURITY_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

function getDefaultCache(): Cache | null {
  try {
    const c = (globalThis as unknown as { caches?: { default?: Cache } }).caches;
    return c?.default ?? null;
  } catch {
    return null;
  }
}

function jsonResponse(
  payload: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...API_SECURITY_HEADERS,
      ...extraHeaders,
    },
  });
}

async function readBoundedText(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        throw new Error('Upstream payload exceeded safety limit');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8').decode(merged);
}

async function fetchGoogleSheetCsvSafely(
  initialUrl: string,
  fetchImpl: typeof fetch,
): Promise<string> {
  if (!isAllowedGoogleSheetUrl(initialUrl)) {
    throw new Error('Rejected disallowed Google Sheet URL');
  }

  let currentUrl = initialUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const response = await fetchImpl(currentUrl, {
      method: 'GET',
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { Accept: 'text/csv, text/plain;q=0.9' },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (response.body) await response.body.cancel();
      if (!location) throw new Error('Redirect missing Location header');
      const nextUrl = new URL(location, currentUrl).toString();
      if (!isAllowedGoogleRedirectUrl(nextUrl)) {
        throw new Error('Blocked redirect to disallowed host');
      }
      currentUrl = nextUrl;
      continue;
    }

    if (!response.ok) {
      if (response.body) await response.body.cancel();
      throw new Error(`Google Sheet returned HTTP ${response.status}`);
    }

    return await readBoundedText(response, MAX_CSV_BYTES);
  }

  throw new Error('Exceeded maximum redirects fetching Google Sheet');
}

async function loadCampaignConfig(
  env: Env,
  ctx: ExecutionContext,
  fetchImpl: typeof fetch,
): Promise<{ source: 'd1' | 'sheet' | 'fallback'; config: CampaignConfig }> {
  const d1Map = await loadD1SiteConfigMap(env.DB, 'danasrai');
  if (d1Map) {
    return { source: 'd1', config: parseCampaignConfigFromMap(d1Map) };
  }

  const sheetUrl = (env.GOOGLE_SHEET_CSV_URL ?? '').trim();
  if (!sheetUrl) {
    return { source: 'fallback', config: DEFAULT_CAMPAIGN_CONFIG };
  }

  const cache = getDefaultCache();
  const cacheKey = new Request(SHEET_CACHE_KEY_URL, { method: 'GET' });
  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      const parsed = (await cached.json()) as { source: 'sheet' | 'fallback'; config: CampaignConfig };
      return parsed;
    }
  }

  try {
    const csvText = await fetchGoogleSheetCsvSafely(sheetUrl, fetchImpl);
    const config = parseAndSanitizeConfigCsv(csvText);
    const result = { source: 'sheet' as const, config };
    if (cache) {
      const cacheRes = new Response(JSON.stringify(result), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': `public, max-age=${SHEET_EDGE_CACHE_TTL}`,
        },
      });
      ctx.waitUntil(cache.put(cacheKey, cacheRes));
    }
    return result;
  } catch (err) {
    console.error(
      JSON.stringify({
        event: 'config_sheet_fetch_failed',
        message: err instanceof Error ? err.message : 'Unknown error',
      }),
    );
    return { source: 'fallback', config: DEFAULT_CAMPAIGN_CONFIG };
  }
}

async function resolveEffectiveTracking(
  env: Env,
): Promise<{ hasD1Row: boolean; config: TrackingPublicConfig }> {
  const d1 = await loadD1TrackingConfigAuthoritative(env.DB, 'danasrai');
  if (d1.hasRow) {
    return { hasD1Row: true, config: d1.config };
  }
  const envId = (env.GOOGLE_ADS_ID ?? '').trim();
  const envLabel = (env.GOOGLE_ADS_CONVERSION_LABEL ?? '').trim();
  if (envId) {
    const validated = validateTrackingPublicConfig({
      google_ads_id: envId,
      google_ads_conv_primary: envLabel || null,
    });
    if (validated.ok) return { hasD1Row: false, config: validated.data };
  }
  return { hasD1Row: false, config: { ...EMPTY_TRACKING_CONFIG } };
}

function buildAdsConversionSendTo(
  env: Env,
  resolved: { hasD1Row: boolean; config: TrackingPublicConfig },
): string | null {
  if (resolved.hasD1Row) {
    return resolved.config.google_ads_id && resolved.config.google_ads_conv_primary
      ? `${resolved.config.google_ads_id}/${resolved.config.google_ads_conv_primary}`
      : null;
  }
  const id = (env.GOOGLE_ADS_ID ?? '').trim();
  const label = (env.GOOGLE_ADS_CONVERSION_LABEL ?? '').trim();
  if (!id || !label) return null;
  return `${id}/${label}`;
}

async function purgeStatsCache(ctx: ExecutionContext): Promise<void> {
  const cache = getDefaultCache();
  if (!cache) return;
  ctx.waitUntil(cache.delete(new Request(STATS_CACHE_KEY_URL, { method: 'GET' })));
}

async function handleStats(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  fetchImpl: typeof fetch,
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405, { Allow: 'GET, HEAD' });
  }

  const cache = getDefaultCache();
  const cacheKey = new Request(STATS_CACHE_KEY_URL, { method: 'GET' });
  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) {
      return request.method === 'HEAD'
        ? new Response(null, { status: cached.status, headers: cached.headers })
        : cached;
    }
  }

  const [{ source, config }, resolvedTracking] = await Promise.all([
    loadCampaignConfig(env, ctx, fetchImpl),
    resolveEffectiveTracking(env),
  ]);
  const tracking = resolvedTracking.config;
  let deltaSen = 0;
  let billplzSen = 0;
  let manualSen = 0;
  let donorCount = 0;
  let supporters: PublicSupporter[] = [];

  try {
    if (env.DB) {
      const live = await getLiveDonationStats(env.DB, config.base_cutoff_utc);
      deltaSen = live.delta_sen;
      billplzSen = live.billplz_delta_sen;
      manualSen = live.manual_delta_sen;
      donorCount = live.donor_count;
      supporters = live.supporters;
    }
  } catch (err) {
    console.error(
      JSON.stringify({
        event: 'd1_stats_failed',
        message: err instanceof Error ? err.message : 'Unknown D1 error',
      }),
    );
  }

  const baseSen = Math.round(config.base_collected_rm * 100);
  const collectedSen = baseSen + deltaSen;
  const collectedRm = Number((collectedSen / 100).toFixed(2));
  const billplzDeltaRm = Number((billplzSen / 100).toFixed(2));
  const manualDeltaRm = Number((manualSen / 100).toFixed(2));
  const remainingRm = Number(Math.max(0, config.target_rm - collectedRm).toFixed(2));
  const progressPct =
    config.target_rm > 0
      ? Number(Math.min(100, (collectedRm / config.target_rm) * 100).toFixed(1))
      : 0;

  const payload: StatsApiResponse = {
    source,
    collected_rm: collectedRm,
    target_rm: config.target_rm,
    progress_pct: progressPct,
    remaining_rm: remainingRm,
    physical_progress_pct: config.physical_progress_pct,
    billplz_delta_rm: billplzDeltaRm,
    manual_delta_rm: manualDeltaRm,
    billplz_donor_count: donorCount,
    lot_price_rm: config.lot_price_rm,
    fpx_tip_rm: config.fpx_tip_rm,
    urgency_text: config.urgency_text,
    banner_active: config.banner_active,
    banner_text: config.banner_text,
    last_updated_label: config.last_updated_label,
    supporters,
    tracking,
  };

  const edgeTtl = source === 'd1' ? D1_STATS_EDGE_CACHE_TTL : STATS_EDGE_CACHE_TTL;
  const response = jsonResponse(payload, 200, {
    'Cache-Control': `public, max-age=15, s-maxage=${edgeTtl}, stale-while-revalidate=30`,
  });

  if (cache) {
    ctx.waitUntil(cache.put(cacheKey, response.clone()));
  }

  return request.method === 'HEAD'
    ? new Response(null, { status: response.status, headers: response.headers })
    : response;
}

async function handleDonate(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  fetchImpl: typeof fetch,
  now: () => Date,
): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405, { Allow: 'POST' });
  }

  const apiKey = (env.BILLPLZ_API_KEY ?? '').trim();
  const collectionId = (env.BILLPLZ_COLLECTION_ID ?? '').trim();
  const xSigKey = (env.BILLPLZ_X_SIGNATURE_KEY ?? '').trim();
  if (!apiKey || !collectionId || !xSigKey || !env.DB) {
    return jsonResponse(
      { error: 'Gerbang pembayaran Billplz belum dikonfigurasikan sepenuhnya.' },
      503,
      { 'Cache-Control': 'no-store' },
    );
  }

  let rawBody = '';
  try {
    rawBody = await readBoundedText(new Response(request.body), MAX_DONATE_JSON_BYTES);
  } catch {
    return jsonResponse({ error: 'Saiz data terlalu besar.' }, 413, { 'Cache-Control': 'no-store' });
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: 'Format JSON tidak sah.' }, 400, { 'Cache-Control': 'no-store' });
  }

  if (parsedBody && typeof parsedBody === 'object' && 'website' in parsedBody) {
    const honeypot = String((parsedBody as Record<string, unknown>).website ?? '').trim();
    if (honeypot.length > 0) {
      return jsonResponse({ error: 'Permintaan tidak sah.' }, 400, { 'Cache-Control': 'no-store' });
    }
  }

  const { config } = await loadCampaignConfig(env, ctx, fetchImpl);
  const validated = validateDonationInput(parsedBody, config.fpx_tip_rm);
  if (!validated.ok) {
    return jsonResponse({ error: validated.error }, 400, { 'Cache-Control': 'no-store' });
  }

  const origin = new URL(request.url).origin;
  const envMode = getBillplzEnvMode(env.BILLPLZ_ENV);
  const lotPrice = config.lot_price_rm > 0 ? config.lot_price_rm : 200;
  const donationRm = validated.data.donation_sen / 100;
  const lotLabel =
    donationRm >= lotPrice && donationRm % lotPrice === 0
      ? ` (${donationRm / lotPrice} Lot Wakaf)`
      : '';

  try {
    const bill = await createBillplzBill(
      {
        collectionId,
        apiKey,
        envMode,
        amountSen: validated.data.total_sen,
        name: validated.data.donor_name,
        email: validated.data.donor_email,
        mobile: validated.data.donor_phone,
        description: `Infaq Pembinaan SRAI Kulim${lotLabel}`,
        callbackUrl: `${origin}/api/billplz/callback`,
        redirectUrl: `${origin}/terima-kasih`,
        reference1Label: 'Niat',
        reference1:
          validated.data.niat_type === 'arwah_parent'
            ? 'Wakaf Ibu Bapa/Arwah'
            : 'Infaq Pembinaan',
      },
      fetchImpl,
    );

    const enrichedAttr = await resolveCampaignAttribution(env.DB, validated.data.attribution);
    validated.data.attribution = enrichedAttr;

    await createPendingDonation(env.DB, bill.id, bill.url, validated.data, now().toISOString());
    await recordFunnelEventD1(
      env.DB,
      'danasrai',
      'bill_created',
      '_all',
      validated.data.donation_sen,
      enrichedAttr,
      now(),
    ).catch(() => {});

    return jsonResponse(
      { bill_id: bill.id, checkout_url: bill.url },
      200,
      { 'Cache-Control': 'no-store' },
    );
  } catch (err) {
    console.error(
      JSON.stringify({
        event: 'billplz_create_failed',
        message: err instanceof Error ? err.message : 'Unknown Billplz error',
      }),
    );
    return jsonResponse(
      { error: 'Sambungan ke Billplz terganggu buat sementara. Sila cuba lagi atau gunakan akaun Bank Islam.' },
      502,
      { 'Cache-Control': 'no-store' },
    );
  }
}

async function handleBillplzCallback(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  fetchImpl: typeof fetch,
  now: () => Date,
): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405, { Allow: 'POST' });
  }

  const xSigKey = (env.BILLPLZ_X_SIGNATURE_KEY ?? '').trim();
  if (!xSigKey || !env.DB) {
    return jsonResponse({ error: 'Callback service not configured' }, 503, { 'Cache-Control': 'no-store' });
  }

  const rawText = await request.text();
  const formParams = new URLSearchParams(rawText);
  const fields: Record<string, string> = {};
  for (const [k, v] of formParams.entries()) {
    fields[k] = v;
  }

  const validSig = await verifyCallbackSignature(fields, xSigKey);
  if (!validSig) {
    return jsonResponse({ error: 'Invalid X-Signature' }, 403, { 'Cache-Control': 'no-store' });
  }

  const billId = (fields.id ?? '').trim();
  if (!billId) {
    return jsonResponse({ error: 'Missing bill id' }, 400);
  }

  const expectedCollection = (env.BILLPLZ_COLLECTION_ID ?? '').trim();
  const cbCollection = (fields.collection_id ?? '').trim();
  if (expectedCollection && cbCollection && cbCollection !== expectedCollection) {
    return jsonResponse({ error: 'Collection mismatch' }, 403, { 'Cache-Control': 'no-store' });
  }

  const isPaid = fields.paid === 'true';
  if (isPaid) {
    const existing = await getDonationByBillId(env.DB, billId);
    if (existing) {
      const paidAmountRaw = fields.paid_amount ?? fields.amount ?? '';
      if (paidAmountRaw !== '') {
        const paidAmountSen = Number(paidAmountRaw);
        if (!Number.isFinite(paidAmountSen) || paidAmountSen < existing.total_sen) {
          console.error(
            JSON.stringify({
              event: 'billplz_amount_mismatch',
              bill_id: billId,
              expected_sen: existing.total_sen,
              received_sen: paidAmountSen,
            }),
          );
          return jsonResponse({ error: 'Amount mismatch' }, 400, { 'Cache-Control': 'no-store' });
        }
      }
    }

    const paidAtUtc = parseBillplzTimestampToUtcIso(fields.paid_at) ?? now().toISOString();
    const { transitioned } = await markDonationPaidIdempotent(env.DB, billId, paidAtUtc);
    if (transitioned) {
      await purgeStatsCache(ctx);
      const record = await getDonationByBillId(env.DB, billId);
      if (record) {
        ctx.waitUntil(logDonationToGas(env.DB, record, env, fetchImpl, now));
      }
    }
  } else {
    await markDonationFailed(env.DB, billId);
  }

  return jsonResponse({ ok: true }, 200, { 'Cache-Control': 'no-store' });
}

async function handleReceipt(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  fetchImpl: typeof fetch,
  now: () => Date,
): Promise<Response> {
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405, { Allow: 'GET' });
  }

  const xSigKey = (env.BILLPLZ_X_SIGNATURE_KEY ?? '').trim();
  if (!xSigKey) {
    return jsonResponse({ error: 'X-Signature key not configured' }, 503, { 'Cache-Control': 'no-store' });
  }

  const url = new URL(request.url);
  const id = (url.searchParams.get('billplz[id]') ?? url.searchParams.get('id') ?? '').trim();
  const paid = (url.searchParams.get('billplz[paid]') ?? url.searchParams.get('paid') ?? '').trim();
  const paidAtRaw = (url.searchParams.get('billplz[paid_at]') ?? url.searchParams.get('paid_at') ?? '').trim();
  const xSignature = (
    url.searchParams.get('billplz[x_signature]') ??
    url.searchParams.get('x_signature') ??
    ''
  ).trim();

  const validSig = await verifyRedirectSignature(
    { id, paid_at: paidAtRaw, paid, x_signature: xSignature },
    xSigKey,
  );
  if (!validSig) {
    return jsonResponse({ error: 'Tandatangan resit tidak sah.' }, 403, { 'Cache-Control': 'no-store' });
  }

  let record = env.DB ? await getDonationByBillId(env.DB, id) : null;

  // Handle callback race condition (including failed -> paid retries): signed redirect confirms paid=true
  if (record && record.status !== 'paid' && paid === 'true') {
    const apiKey = (env.BILLPLZ_API_KEY ?? '').trim();
    const expectedCollection = (env.BILLPLZ_COLLECTION_ID ?? '').trim();
    if (apiKey) {
      try {
        const remote = await fetchBillplzBill(id, apiKey, getBillplzEnvMode(env.BILLPLZ_ENV), fetchImpl);
        const collectionOk = !expectedCollection || !remote.collection_id || remote.collection_id === expectedCollection;
        const settledSen = Number(remote.paid_amount || remote.amount || 0);
        const amountOk = settledSen >= record.total_sen;
        if (remote.paid && collectionOk && amountOk) {
          const paidAtUtc =
            parseBillplzTimestampToUtcIso(remote.paid_at ?? paidAtRaw) ?? now().toISOString();
          const { transitioned } = await markDonationPaidIdempotent(env.DB, id, paidAtUtc);
          record = await getDonationByBillId(env.DB, id);
          if (transitioned && record) {
            await purgeStatsCache(ctx);
            ctx.waitUntil(logDonationToGas(env.DB, record, env, fetchImpl, now));
          }
        }
      } catch (err) {
        console.error(
          JSON.stringify({
            event: 'receipt_billplz_reconcile_failed',
            bill_id: id,
            message: err instanceof Error ? err.message : 'Unknown error',
          }),
        );
      }
    }
  }

  if (!record) {
    return jsonResponse({ error: 'Rekod sumbangan tidak ditemui.' }, 404, { 'Cache-Control': 'no-store' });
  }

  const resolvedTracking = await resolveEffectiveTracking(env);
  const responsePayload: ReceiptApiResponse = {
    bill_id: record.billplz_bill_id,
    status: record.status,
    donation_rm: Number((record.donation_sen / 100).toFixed(2)),
    fee_tip_rm: Number((record.fee_tip_sen / 100).toFixed(2)),
    total_rm: Number((record.total_sen / 100).toFixed(2)),
    donor_name: record.donor_name,
    niat_type: record.niat_type,
    niat_name: record.niat_name,
    paid_at: record.paid_at,
    ads_conversion_send_to:
      record.status === 'paid' ? buildAdsConversionSendTo(env, resolvedTracking) : null,
    tracking: resolvedTracking.config,
  };

  return jsonResponse(responsePayload, 200, { 'Cache-Control': 'no-store' });
}

async function handleTrack(
  request: Request,
  env: Env,
  now: () => Date,
): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({ error: 'Method Not Allowed' }, 405, { Allow: 'POST' });
  }

  const reqOrigin = request.headers.get('Origin');
  const expectedOrigin = new URL(request.url).origin;
  if (reqOrigin && reqOrigin !== expectedOrigin) {
    return jsonResponse({ error: 'Forbidden origin' }, 403, { 'Cache-Control': 'no-store' });
  }

  let rawBody = '';
  try {
    rawBody = await readBoundedText(new Response(request.body), MAX_TRACK_JSON_BYTES);
  } catch {
    return jsonResponse({ error: 'Payload too large' }, 413, { 'Cache-Control': 'no-store' });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return jsonResponse({ error: 'Invalid JSON' }, 400, { 'Cache-Control': 'no-store' });
  }

  if (!parsed || typeof parsed !== 'object') {
    return jsonResponse({ error: 'Invalid payload' }, 400, { 'Cache-Control': 'no-store' });
  }

  const body = parsed as Record<string, unknown>;
  const eventName = typeof body.event_name === 'string' ? body.event_name.trim() : '';
  if (!ALLOWED_TRACK_EVENTS.has(eventName as DanasraiFunnelEvent)) {
    return jsonResponse({ error: 'Disallowed event_name' }, 400, { 'Cache-Control': 'no-store' });
  }

  const metaKey =
    typeof body.meta_key === 'string' && /^[a-z0-9_-]{1,32}$/.test(body.meta_key.trim())
      ? body.meta_key.trim()
      : '_all';

  if (env.DB) {
    try {
      const attr = await resolveCampaignAttribution(env.DB, sanitizeAttribution(body.attribution));
      await recordFunnelEventD1(env.DB, 'danasrai', eventName, metaKey, 0, attr, now());
    } catch {
      // Fail-safe: tracking errors never disrupt visitor UX
    }
  }

  return new Response(null, {
    status: 204,
    headers: {
      ...API_SECURITY_HEADERS,
      'Cache-Control': 'no-store',
    },
  });
}

export function createWorkerHandler(deps?: {
  fetchImpl?: typeof fetch;
  now?: () => Date;
}): ExportedHandler<Env> {
  const fetchImpl = deps?.fetchImpl ?? fetch;
  const now = deps?.now ?? (() => new Date());

  return {
    async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
      const url = new URL(request.url);

      if (url.pathname === '/api/stats') {
        return handleStats(request, env, ctx, fetchImpl);
      }
      if (url.pathname === '/api/donate') {
        return handleDonate(request, env, ctx, fetchImpl, now);
      }
      if (url.pathname === '/api/track') {
        return handleTrack(request, env, now);
      }
      if (url.pathname === '/api/billplz/callback') {
        return handleBillplzCallback(request, env, ctx, fetchImpl, now);
      }
      if (url.pathname === '/api/receipt') {
        return handleReceipt(request, env, ctx, fetchImpl, now);
      }
      if (url.pathname.startsWith('/api/')) {
        return jsonResponse({ error: 'Not Found' }, 404, { 'Cache-Control': 'no-store' });
      }

      return env.ASSETS.fetch(request);
    },
  };
}

export default createWorkerHandler();
