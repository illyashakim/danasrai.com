import { DEFAULT_CAMPAIGN_CONFIG } from './config.ts';
import { sanitizeAttribution, type AttributionEnvelope } from './marketing.ts';

export type NiatType = 'self' | 'arwah_parent';

export interface ValidatedDonationInput {
  donation_sen: number;
  fee_tip_sen: number;
  total_sen: number;
  donor_name: string;
  display_name: string;
  is_anonymous: boolean;
  donor_email: string | null;
  donor_phone: string | null;
  niat_type: NiatType;
  niat_name: string | null;
  attribution: AttributionEnvelope;
}

export type ValidationResult =
  | { ok: true; data: ValidatedDonationInput }
  | { ok: false; error: string };

const MIN_DONATION_RM = 10;
const MAX_DONATION_RM = 30_000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function sanitizePlainText(raw: unknown, maxLength: number): string {
  if (typeof raw !== 'string') return '';
  const withoutBlocks = raw.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ');
  const withoutTags = withoutBlocks.replace(/<[^>]*>/g, ' ');
  const withoutControls = withoutTags.replace(/[\u0000-\u001F\u007F]/g, ' ');
  return withoutControls.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function normalizeMalaysiaPhone(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return null;

  let normalized = digits;
  if (normalized.startsWith('0')) {
    normalized = `60${normalized.slice(1)}`;
  }

  if (!/^60[1-9][0-9]{7,10}$/.test(normalized)) {
    return null;
  }
  return normalized;
}

export function formatPublicDisplayName(donorName: string, isAnonymous: boolean): string {
  if (isAnonymous) return 'Hamba Allah';
  const cleaned = sanitizePlainText(donorName, 100);
  if (!cleaned) return 'Hamba Allah';

  const parts = cleaned.split(' ').filter(Boolean);
  if (parts.length === 1) return parts[0];

  const first = parts[0];
  const secondInitial = parts[1].charAt(0).toUpperCase();
  return secondInitial ? `${first} ${secondInitial}.` : first;
}

export function validateDonationInput(
  payload: unknown,
  fpxTipRm: number = DEFAULT_CAMPAIGN_CONFIG.fpx_tip_rm,
): ValidationResult {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: 'Data borang tidak sah.' };
  }

  const input = payload as Record<string, unknown>;

  const rawAmount =
    typeof input.donation_rm === 'number'
      ? input.donation_rm
      : typeof input.donation_rm === 'string'
        ? Number(input.donation_rm.trim().replace(/,/g, ''))
        : NaN;

  if (!Number.isFinite(rawAmount) || rawAmount < MIN_DONATION_RM || rawAmount > MAX_DONATION_RM) {
    return {
      ok: false,
      error: `Jumlah sumbangan mestilah antara RM${MIN_DONATION_RM} hingga RM${MAX_DONATION_RM.toLocaleString('en-MY')}.`,
    };
  }

  const donorName = sanitizePlainText(input.donor_name, 100);
  if (donorName.length < 2) {
    return { ok: false, error: 'Sila masukkan nama penuh anda (minimum 2 aksara).' };
  }

  const rawEmail = typeof input.donor_email === 'string' ? input.donor_email.trim() : '';
  const rawPhone = typeof input.donor_phone === 'string' ? input.donor_phone.trim() : '';

  let donorEmail: string | null = null;
  if (rawEmail.length > 0) {
    if (rawEmail.length > 160 || !EMAIL_REGEX.test(rawEmail)) {
      return { ok: false, error: 'Format alamat emel tidak sah.' };
    }
    donorEmail = rawEmail.toLowerCase();
  }

  let donorPhone: string | null = null;
  if (rawPhone.length > 0) {
    donorPhone = normalizeMalaysiaPhone(rawPhone);
    if (!donorPhone) {
      return { ok: false, error: 'Format nombor telefon Malaysia tidak sah (contoh: 012-3456789).' };
    }
  }

  if (!donorEmail && !donorPhone) {
    return { ok: false, error: 'Sila isi sekurang-kurangnya emel atau nombor telefon untuk resit Billplz.' };
  }

  const isAnonymous = Boolean(input.is_anonymous);
  const coverFpxFee = Boolean(input.cover_fpx_fee);
  const safeTipRm = Number.isFinite(fpxTipRm) && fpxTipRm >= 0 && fpxTipRm <= 10 ? fpxTipRm : DEFAULT_CAMPAIGN_CONFIG.fpx_tip_rm;

  const donationSen = Math.round(rawAmount * 100);
  const feeTipSen = coverFpxFee ? Math.round(safeTipRm * 100) : 0;
  const totalSen = donationSen + feeTipSen;

  const niatType: NiatType = input.niat_type === 'arwah_parent' ? 'arwah_parent' : 'self';
  const rawNiatName = niatType === 'arwah_parent' ? sanitizePlainText(input.niat_name, 120) : '';
  const niatName = rawNiatName.length > 0 ? rawNiatName : null;
  const attribution = sanitizeAttribution(input.attribution);

  return {
    ok: true,
    data: {
      donation_sen: donationSen,
      fee_tip_sen: feeTipSen,
      total_sen: totalSen,
      donor_name: donorName,
      display_name: formatPublicDisplayName(donorName, isAnonymous),
      is_anonymous: isAnonymous,
      donor_email: donorEmail,
      donor_phone: donorPhone,
      niat_type: niatType,
      niat_name: niatName,
      attribution,
    },
  };
}
