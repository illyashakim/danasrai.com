import type { D1Database } from '@cloudflare/workers-types';
import type { Env } from '../env.d.ts';
import type { ValidatedDonationInput } from './validation.ts';

export interface DonationRecord {
  billplz_bill_id: string;
  status: 'pending' | 'paid' | 'failed';
  donation_sen: number;
  fee_tip_sen: number;
  total_sen: number;
  donor_name: string;
  display_name: string;
  is_anonymous: number;
  donor_email: string | null;
  donor_phone: string | null;
  niat_type: 'self' | 'arwah_parent';
  niat_name: string | null;
  billplz_url: string | null;
  created_at: string;
  paid_at: string | null;
  gas_logged_at: string | null;
}

export interface PublicSupporter {
  display_name: string;
  donation_sen: number;
  paid_at: string;
}

export interface LiveD1Stats {
  delta_sen: number;
  billplz_delta_sen: number;
  manual_delta_sen: number;
  donor_count: number;
  supporters: PublicSupporter[];
}

const GAS_TIMEOUT_MS = 5000;

export async function createPendingDonation(
  db: D1Database,
  billId: string,
  billUrl: string,
  input: ValidatedDonationInput,
  createdAtUtc: string,
): Promise<void> {
  const attr = input.attribution;
  await db
    .prepare(
      `INSERT INTO donations (
        billplz_bill_id, status, donation_sen, fee_tip_sen, total_sen,
        donor_name, display_name, is_anonymous, donor_email, donor_phone,
        niat_type, niat_name, billplz_url, created_at,
        campaign_code, utm_source, utm_medium, utm_campaign, utm_content, utm_term, gclid, referrer_host
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      billId,
      'pending',
      input.donation_sen,
      input.fee_tip_sen,
      input.total_sen,
      input.donor_name,
      input.display_name,
      input.is_anonymous ? 1 : 0,
      input.donor_email,
      input.donor_phone,
      input.niat_type,
      input.niat_name,
      billUrl,
      createdAtUtc,
      attr?.campaign_code ?? null,
      attr?.utm_source ?? null,
      attr?.utm_medium ?? null,
      attr?.utm_campaign ?? null,
      attr?.utm_content ?? null,
      attr?.utm_term ?? null,
      attr?.gclid ?? null,
      attr?.referrer_host ?? null,
    )
    .run();
}

export async function markDonationPaidIdempotent(
  db: D1Database,
  billId: string,
  paidAtUtc: string,
): Promise<{ transitioned: boolean }> {
  const result = await db
    .prepare(
      `UPDATE donations
       SET status = 'paid', paid_at = ?
       WHERE billplz_bill_id = ? AND status != 'paid'`,
    )
    .bind(paidAtUtc, billId)
    .run();
  const changes = Number(result?.meta?.changes ?? 0);
  return { transitioned: changes > 0 };
}

export async function markDonationFailed(db: D1Database, billId: string): Promise<void> {
  await db
    .prepare(
      `UPDATE donations
       SET status = 'failed'
       WHERE billplz_bill_id = ? AND status != 'paid'`,
    )
    .bind(billId)
    .run();
}

export async function getDonationByBillId(
  db: D1Database,
  billId: string,
): Promise<DonationRecord | null> {
  const row = await db
    .prepare(
      `SELECT billplz_bill_id, status, donation_sen, fee_tip_sen, total_sen,
              donor_name, display_name, is_anonymous, donor_email, donor_phone,
              niat_type, niat_name, billplz_url, created_at, paid_at, gas_logged_at
       FROM donations
       WHERE billplz_bill_id = ?`,
    )
    .bind(billId)
    .first<DonationRecord>();
  return row ?? null;
}

export async function getLiveDonationStats(
  db: D1Database,
  baseCutoffUtc: string,
): Promise<LiveD1Stats> {
  const agg = await db
    .prepare(
      `SELECT COALESCE(SUM(donation_sen), 0) AS delta_sen,
              COUNT(*) AS donor_count
       FROM donations
       WHERE status = 'paid' AND paid_at IS NOT NULL AND paid_at >= ?`,
    )
    .bind(baseCutoffUtc)
    .first<{ delta_sen: number | null; donor_count: number | null }>();

  let manualSen = 0;
  let manualCount = 0;
  try {
    const manualAgg = await db
      .prepare(
        `SELECT COALESCE(SUM(amount_sen), 0) AS manual_sen,
                COUNT(*) AS manual_count
         FROM manual_collections
         WHERE site_key = 'danasrai' AND received_at >= ?`,
      )
      .bind(baseCutoffUtc)
      .first<{ manual_sen: number | null; manual_count: number | null }>();
    manualSen = Number(manualAgg?.manual_sen ?? 0);
    manualCount = Number(manualAgg?.manual_count ?? 0);
  } catch {
    // Fallback cleanly if manual_collections table is absent in isolated unit mocks
  }

  let recentRows: PublicSupporter[] = [];
  try {
    const unionRes = await db
      .prepare(
        `SELECT display_name, donation_sen, paid_at FROM (
           SELECT display_name, donation_sen, paid_at
           FROM donations
           WHERE status = 'paid' AND paid_at IS NOT NULL
           UNION ALL
           SELECT display_name, amount_sen AS donation_sen, received_at AS paid_at
           FROM manual_collections
           WHERE site_key = 'danasrai' AND show_in_feed = 1
         )
         ORDER BY paid_at DESC
         LIMIT 20`,
      )
      .all<PublicSupporter>();
    recentRows = unionRes?.results ?? [];
  } catch {
    const recent = await db
      .prepare(
        `SELECT display_name, donation_sen, paid_at
         FROM donations
         WHERE status = 'paid' AND paid_at IS NOT NULL
         ORDER BY paid_at DESC
         LIMIT 20`,
      )
      .all<PublicSupporter>();
    recentRows = recent?.results ?? [];
  }

  const supporters: PublicSupporter[] = recentRows.map((row) => ({
    display_name: row.display_name,
    donation_sen: Number(row.donation_sen),
    paid_at: row.paid_at,
  }));

  const billplzSen = Number(agg?.delta_sen ?? 0);
  return {
    delta_sen: billplzSen + manualSen,
    billplz_delta_sen: billplzSen,
    manual_delta_sen: manualSen,
    donor_count: Number(agg?.donor_count ?? 0) + manualCount,
    supporters,
  };
}

export async function logDonationToGas(
  db: D1Database,
  record: DonationRecord,
  env: Env,
  fetchImpl: typeof fetch = fetch,
  now: () => Date = () => new Date(),
): Promise<void> {
  const webhookUrl = (env.GAS_LOG_WEBHOOK_URL ?? '').trim();
  if (!webhookUrl) return;

  try {
    const parsed = new URL(webhookUrl);
    if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'script.google.com') {
      return;
    }

    const res = await fetchImpl(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        secret: (env.GAS_LOG_SECRET ?? '').trim(),
        bill_id: record.billplz_bill_id,
        paid_at_utc: record.paid_at ?? now().toISOString(),
        donor_name: record.donor_name,
        display_name: record.display_name,
        is_anonymous: Boolean(record.is_anonymous),
        donation_rm: Number((record.donation_sen / 100).toFixed(2)),
        fee_tip_rm: Number((record.fee_tip_sen / 100).toFixed(2)),
        total_rm: Number((record.total_sen / 100).toFixed(2)),
        niat_type: record.niat_type,
        niat_name: record.niat_name ?? '',
        donor_email: record.donor_email ?? '',
        donor_phone: record.donor_phone ?? '',
      }),
      signal: AbortSignal.timeout(GAS_TIMEOUT_MS),
    });

    if (res.ok) {
      const bodyText = await res.text().catch(() => '');
      let gasOk = false;
      try {
        const parsedBody = JSON.parse(bodyText) as { ok?: unknown };
        gasOk = parsedBody?.ok === true;
      } catch {
        gasOk = false;
      }

      if (gasOk) {
        await db
          .prepare('UPDATE donations SET gas_logged_at = ? WHERE billplz_bill_id = ?')
          .bind(now().toISOString(), record.billplz_bill_id)
          .run();
      } else {
        console.error(
          JSON.stringify({
            event: 'gas_log_app_error',
            bill_id: record.billplz_bill_id,
            snippet: bodyText.slice(0, 160),
          }),
        );
      }
    } else {
      console.error(
        JSON.stringify({
          event: 'gas_log_http_error',
          bill_id: record.billplz_bill_id,
          status: res.status,
        }),
      );
    }
  } catch (err) {
    console.error(
      JSON.stringify({
        event: 'gas_log_failed',
        bill_id: record.billplz_bill_id,
        message: err instanceof Error ? err.message : 'Unknown GAS error',
      }),
    );
  }
}
