export interface CampaignConfig {
  base_collected_rm: number;
  base_cutoff_utc: string;
  target_rm: number;
  physical_progress_pct: number;
  lot_price_rm: number;
  fpx_tip_rm: number;
  urgency_text: string;
  banner_active: boolean;
  banner_text: string;
  last_updated_label: string;
}

export const DEFAULT_CAMPAIGN_CONFIG: CampaignConfig = {
  base_collected_rm: 4016613.76,
  base_cutoff_utc: '2026-12-21T16:00:00.000Z',
  target_rm: 7250000,
  physical_progress_pct: 85,
  lot_price_rm: 200,
  fpx_tip_rm: 1.5,
  urgency_text: '85% sudah siap — sokongan anda bantu pembinaan terus berjalan lancar',
  banner_active: false,
  banner_text: '',
  last_updated_label: 'Disember 2026',
};

const ALLOWED_SHEET_HOSTS = new Set([
  'docs.google.com',
  'spreadsheets.google.com',
]);

export function toUtcIso(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const match =
    /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2}):(\d{2})(?:\.(\d{1,3}))?\s*(Z|[+-]\d{2}:?\d{2})$/i.exec(
      trimmed,
    );
  if (!match) return null;

  const [, yStr, mStr, dStr, hStr, minStr, sStr, msStr, tzRaw] = match;
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const hour = Number(hStr);
  const minute = Number(minStr);
  const second = Number(sStr);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59 || second > 59) {
    return null;
  }

  // Reject impossible calendar rollovers like 2026-02-30
  const checkCal = new Date(Date.UTC(year, month - 1, day));
  if (
    checkCal.getUTCFullYear() !== year ||
    checkCal.getUTCMonth() !== month - 1 ||
    checkCal.getUTCDate() !== day
  ) {
    return null;
  }

  const tzNorm =
    tzRaw.toUpperCase() === 'Z'
      ? 'Z'
      : tzRaw.includes(':')
        ? tzRaw
        : `${tzRaw.slice(0, 3)}:${tzRaw.slice(3)}`;
  const iso = `${yStr}-${mStr}-${dStr}T${hStr}:${minStr}:${sStr}${msStr ? `.${msStr}` : ''}${tzNorm}`;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

export function isAllowedGoogleSheetUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return false;
    if (!ALLOWED_SHEET_HOSTS.has(parsed.hostname.toLowerCase())) return false;
    if (!parsed.pathname.startsWith('/spreadsheets/')) return false;
    return true;
  } catch {
    return false;
  }
}

export function isAllowedGoogleRedirectUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_SHEET_HOSTS.has(host)) return true;
    if (host === 'googleusercontent.com' || host.endsWith('.googleusercontent.com')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function sanitizeConfigText(raw: string, maxLength: number): string {
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').replace(/\s+/g, ' ').trim();
  return cleaned.slice(0, maxLength);
}

function parseBoundedNumber(
  raw: string | undefined,
  min: number,
  max: number,
  fallback: number,
): number {
  if (raw === undefined) return fallback;
  const cleaned = raw.trim().replace(/,/g, '');
  if (!cleaned) return fallback;
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < min || num > max) return fallback;
  return num;
}

/**
 * RFC-4180 minimal CSV parser (handles quoted commas, escaped quotes, and UTF-8 BOM).
 */
export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i++;
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else if (ch === '\n') {
      currentRow.push(currentField);
      rows.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

export function parseCampaignConfigFromMap(record: Record<string, string>): CampaignConfig {
  const get = (k: string): string | undefined => record[k];
  const rawCutoff = get('base_cutoff_iso');
  const parsedCutoff = rawCutoff ? toUtcIso(rawCutoff) : null;
  const rawUrgency = get('urgency_text');
  const rawBannerActive = get('banner_active');
  const rawBannerText = get('banner_text');
  const rawUpdated = get('last_updated_label');

  return {
    base_collected_rm: parseBoundedNumber(
      get('base_collected_rm'),
      0,
      100_000_000,
      DEFAULT_CAMPAIGN_CONFIG.base_collected_rm,
    ),
    base_cutoff_utc: parsedCutoff ?? DEFAULT_CAMPAIGN_CONFIG.base_cutoff_utc,
    target_rm: parseBoundedNumber(
      get('target_rm'),
      1000,
      100_000_000,
      DEFAULT_CAMPAIGN_CONFIG.target_rm,
    ),
    physical_progress_pct: parseBoundedNumber(
      get('physical_progress_pct'),
      0,
      100,
      DEFAULT_CAMPAIGN_CONFIG.physical_progress_pct,
    ),
    lot_price_rm: parseBoundedNumber(
      get('lot_price_rm'),
      10,
      10_000,
      DEFAULT_CAMPAIGN_CONFIG.lot_price_rm,
    ),
    fpx_tip_rm: parseBoundedNumber(
      get('fpx_tip_rm'),
      0,
      10,
      DEFAULT_CAMPAIGN_CONFIG.fpx_tip_rm,
    ),
    urgency_text:
      rawUrgency && sanitizeConfigText(rawUrgency, 200).length > 0
        ? sanitizeConfigText(rawUrgency, 200)
        : DEFAULT_CAMPAIGN_CONFIG.urgency_text,
    banner_active:
      rawBannerActive !== undefined
        ? rawBannerActive.toLowerCase() === 'true'
        : DEFAULT_CAMPAIGN_CONFIG.banner_active,
    banner_text:
      rawBannerText !== undefined
        ? sanitizeConfigText(rawBannerText, 240)
        : DEFAULT_CAMPAIGN_CONFIG.banner_text,
    last_updated_label:
      rawUpdated && sanitizeConfigText(rawUpdated, 60).length > 0
        ? sanitizeConfigText(rawUpdated, 60)
        : DEFAULT_CAMPAIGN_CONFIG.last_updated_label,
  };
}

export function parseAndSanitizeConfigCsv(csvText: string): CampaignConfig {
  const rows = parseCsvRows(csvText);
  const record: Record<string, string> = {};

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length < 2) continue;
    const key = row[0].trim().toLowerCase();
    if (!key || key === 'key') continue;
    record[key] = row[1].trim();
  }

  return parseCampaignConfigFromMap(record);
}
