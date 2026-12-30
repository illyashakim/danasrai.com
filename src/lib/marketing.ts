import type { D1Database } from '@cloudflare/workers-types';

export interface TrackingPublicConfig {
  google_ads_id: string | null;
  google_ads_conv_primary: string | null;
  google_ads_conv_secondary: string | null;
  ga4_measurement_id: string | null;
  meta_pixel_id: string | null;
  tiktok_pixel_id: string | null;
}

export const EMPTY_TRACKING_CONFIG: TrackingPublicConfig = {
  google_ads_id: null,
  google_ads_conv_primary: null,
  google_ads_conv_secondary: null,
  ga4_measurement_id: null,
  meta_pixel_id: null,
  tiktok_pixel_id: null,
};

export interface AttributionEnvelope {
  campaign_code: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  gclid: string | null;
  referrer_host: string | null;
}

export type DanasraiFunnelEvent =
  | 'page_view'
  | 'select_amount'
  | 'begin_checkout'
  | 'bill_created'
  | 'manual_intent';

export interface TrackEventInput {
  event_name: string;
  meta_key?: string;
  value_sen?: number;
  attribution?: Partial<AttributionEnvelope>;
}

const GOOGLE_ADS_ID_RE = /^AW-[0-9]{6,14}$/;
const GOOGLE_ADS_CONV_RE = /^[A-Za-z0-9_-]{8,32}$/;
const GA4_ID_RE = /^G-[A-Z0-9]{6,14}$/;
const META_PIXEL_RE = /^[0-9]{12,18}$/;
const TIKTOK_PIXEL_RE = /^[A-Z0-9]{14,26}$/;

const CAMPAIGN_CODE_RE = /^[a-z0-9]{3,12}$/;
const UTM_TOKEN_RE = /^[A-Za-z0-9_.-]{1,64}$/;
const GCLID_RE = /^[A-Za-z0-9_-]{4,120}$/;
const HOSTNAME_RE = /^[a-z0-9.-]{3,120}$/;

function validateOptionalPattern(
  raw: unknown,
  pattern: RegExp,
  fieldLabel: string,
): { ok: true; value: string | null } | { ok: false; error: string } {
  if (raw === null || raw === undefined) return { ok: true, value: null };
  if (typeof raw !== 'string') {
    return { ok: false, error: `${fieldLabel} mestilah teks yang sah.` };
  }
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  if (!pattern.test(trimmed)) {
    return { ok: false, error: `Format ${fieldLabel} tidak sah.` };
  }
  return { ok: true, value: trimmed };
}

export function validateTrackingPublicConfig(
  raw: Record<string, unknown>,
): { ok: true; data: TrackingPublicConfig } | { ok: false; error: string } {
  const gads = validateOptionalPattern(raw.google_ads_id, GOOGLE_ADS_ID_RE, 'Google Ads ID');
  if (!gads.ok) return gads;

  const conv1 = validateOptionalPattern(
    raw.google_ads_conv_primary,
    GOOGLE_ADS_CONV_RE,
    'Google Ads Conversion Label Utama',
  );
  if (!conv1.ok) return conv1;

  const conv2 = validateOptionalPattern(
    raw.google_ads_conv_secondary,
    GOOGLE_ADS_CONV_RE,
    'Google Ads Conversion Label Sekunder',
  );
  if (!conv2.ok) return conv2;

  const ga4 = validateOptionalPattern(raw.ga4_measurement_id, GA4_ID_RE, 'GA4 Measurement ID');
  if (!ga4.ok) return ga4;

  const meta = validateOptionalPattern(raw.meta_pixel_id, META_PIXEL_RE, 'Meta Pixel ID');
  if (!meta.ok) return meta;

  const tiktok = validateOptionalPattern(raw.tiktok_pixel_id, TIKTOK_PIXEL_RE, 'TikTok Pixel ID');
  if (!tiktok.ok) return tiktok;

  return {
    ok: true,
    data: {
      google_ads_id: gads.value,
      google_ads_conv_primary: conv1.value,
      google_ads_conv_secondary: conv2.value,
      ga4_measurement_id: ga4.value,
      meta_pixel_id: meta.value,
      tiktok_pixel_id: tiktok.value,
    },
  };
}

function cleanPatternToken(raw: unknown, pattern: RegExp, lowercase = false): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = lowercase ? raw.trim().toLowerCase() : raw.trim();
  if (!trimmed || !pattern.test(trimmed)) return null;
  return trimmed;
}

function extractSafeHostname(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.includes('://')) {
    try {
      const host = new URL(trimmed).hostname.toLowerCase();
      return HOSTNAME_RE.test(host) ? host : null;
    } catch {
      return null;
    }
  }
  const host = trimmed.toLowerCase().split('/')[0].split('?')[0];
  return HOSTNAME_RE.test(host) ? host : null;
}

export function sanitizeAttribution(raw: unknown): AttributionEnvelope {
  if (!raw || typeof raw !== 'object') {
    return {
      campaign_code: null,
      utm_source: null,
      utm_medium: null,
      utm_campaign: null,
      utm_content: null,
      utm_term: null,
      gclid: null,
      referrer_host: null,
    };
  }
  const obj = raw as Record<string, unknown>;
  return {
    campaign_code: cleanPatternToken(obj.campaign_code, CAMPAIGN_CODE_RE, true),
    utm_source: cleanPatternToken(obj.utm_source, UTM_TOKEN_RE, true),
    utm_medium: cleanPatternToken(obj.utm_medium, UTM_TOKEN_RE, true),
    utm_campaign: cleanPatternToken(obj.utm_campaign, UTM_TOKEN_RE, true),
    utm_content: cleanPatternToken(obj.utm_content, UTM_TOKEN_RE, true),
    utm_term: cleanPatternToken(obj.utm_term, UTM_TOKEN_RE, true),
    gclid: cleanPatternToken(obj.gclid, GCLID_RE, false),
    referrer_host: extractSafeHostname(obj.referrer_host),
  };
}

export function getMytDateString(now: Date = new Date()): string {
  const mytMs = now.getTime() + 8 * 60 * 60 * 1000;
  return new Date(mytMs).toISOString().slice(0, 10);
}

export async function loadD1SiteConfigMap(
  db: D1Database | undefined,
  siteKey: 'danasrai' | 'muzakki',
): Promise<Record<string, string> | null> {
  if (!db) return null;
  try {
    const res = await db
      .prepare('SELECT config_key, config_value FROM site_configs WHERE site_key = ?')
      .bind(siteKey)
      .all<{ config_key: string; config_value: string }>();
    const rows = res?.results ?? [];
    if (rows.length === 0) return null;
    const map: Record<string, string> = {};
    for (const row of rows) {
      map[row.config_key] = row.config_value;
    }
    return map;
  } catch {
    return null;
  }
}

interface TrackingConfigRow {
  google_ads_id: string | null;
  google_ads_conv_primary: string | null;
  google_ads_conv_secondary: string | null;
  ga4_measurement_id: string | null;
  meta_pixel_id: string | null;
  tiktok_pixel_id: string | null;
  google_ads_enabled: number;
  ga4_enabled: number;
  meta_enabled: number;
  tiktok_enabled: number;
}

export async function loadD1TrackingConfigAuthoritative(
  db: D1Database | undefined,
  siteKey: 'danasrai' | 'muzakki',
): Promise<{ hasRow: boolean; config: TrackingPublicConfig }> {
  if (!db) return { hasRow: false, config: { ...EMPTY_TRACKING_CONFIG } };
  try {
    const row = await db
      .prepare(
        `SELECT google_ads_id, google_ads_conv_primary, google_ads_conv_secondary,
                ga4_measurement_id, meta_pixel_id, tiktok_pixel_id,
                google_ads_enabled, ga4_enabled, meta_enabled, tiktok_enabled
         FROM tracking_configs WHERE site_key = ?`,
      )
      .bind(siteKey)
      .first<TrackingConfigRow>();
    if (!row) return { hasRow: false, config: { ...EMPTY_TRACKING_CONFIG } };

    const candidate = {
      google_ads_id: row.google_ads_enabled ? row.google_ads_id : null,
      google_ads_conv_primary: row.google_ads_enabled ? row.google_ads_conv_primary : null,
      google_ads_conv_secondary: row.google_ads_enabled ? row.google_ads_conv_secondary : null,
      ga4_measurement_id: row.ga4_enabled ? row.ga4_measurement_id : null,
      meta_pixel_id: row.meta_enabled ? row.meta_pixel_id : null,
      tiktok_pixel_id: row.tiktok_enabled ? row.tiktok_pixel_id : null,
    };
    const validated = validateTrackingPublicConfig(candidate);
    return {
      hasRow: true,
      config: validated.ok ? validated.data : { ...EMPTY_TRACKING_CONFIG },
    };
  } catch {
    return { hasRow: false, config: { ...EMPTY_TRACKING_CONFIG } };
  }
}

export async function loadD1TrackingConfig(
  db: D1Database | undefined,
  siteKey: 'danasrai' | 'muzakki',
): Promise<TrackingPublicConfig> {
  const res = await loadD1TrackingConfigAuthoritative(db, siteKey);
  return res.config;
}

export async function resolveCampaignAttribution(
  db: D1Database | undefined,
  attr: AttributionEnvelope,
): Promise<AttributionEnvelope> {
  if (!db || !attr.campaign_code) return attr;
  try {
    const row = await db
      .prepare(
        `SELECT utm_source, utm_medium, utm_campaign, utm_content
         FROM campaigns WHERE code = ? AND is_active = 1`,
      )
      .bind(attr.campaign_code)
      .first<{
        utm_source: string;
        utm_medium: string;
        utm_campaign: string;
        utm_content: string | null;
      }>();
    if (!row) return attr;
    return {
      ...attr,
      utm_source: attr.utm_source ?? cleanPatternToken(row.utm_source, UTM_TOKEN_RE, true),
      utm_medium: attr.utm_medium ?? cleanPatternToken(row.utm_medium, UTM_TOKEN_RE, true),
      utm_campaign: attr.utm_campaign ?? cleanPatternToken(row.utm_campaign, UTM_TOKEN_RE, true),
      utm_content: attr.utm_content ?? cleanPatternToken(row.utm_content, UTM_TOKEN_RE, true),
    };
  } catch {
    return attr;
  }
}

export async function recordFunnelEventD1(
  db: D1Database | undefined,
  siteKey: 'danasrai' | 'muzakki',
  eventName: string,
  metaKey: string,
  valueSen: number,
  attr: AttributionEnvelope,
  now: Date = new Date(),
): Promise<void> {
  if (!db) return;
  const statDate = getMytDateString(now);
  const campaignCode = attr.campaign_code ?? '_direct';
  const utmSource = attr.utm_source ?? (attr.gclid ? 'google_ads' : '_direct');
  const safeMeta = /^[a-z0-9_-]{1,32}$/.test(metaKey) ? metaKey : '_all';
  const safeVal = Number.isFinite(valueSen) && valueSen > 0 ? Math.round(valueSen) : 0;

  await db
    .prepare(
      `INSERT INTO funnel_daily_stats (
         stat_date, site_key, event_name, campaign_code, utm_source, meta_key, event_count, value_sum_sen
       ) VALUES (?, ?, ?, ?, ?, ?, 1, ?)
       ON CONFLICT (stat_date, site_key, event_name, campaign_code, utm_source, meta_key)
       DO UPDATE SET
         event_count = funnel_daily_stats.event_count + 1,
         value_sum_sen = funnel_daily_stats.value_sum_sen + excluded.value_sum_sen`,
    )
    .bind(statDate, siteKey, eventName, campaignCode, utmSource, safeMeta, safeVal)
    .run();
}
