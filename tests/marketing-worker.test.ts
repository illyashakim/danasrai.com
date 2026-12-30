import test from 'node:test';
import assert from 'node:assert/strict';
import type { D1Database, ExecutionContext, Fetcher } from '@cloudflare/workers-types';
import { createWorkerHandler } from '../src/worker.ts';
import type { Env } from '../src/env.d.ts';
import { buildCleanBrowserUrl, appendNeutralFormRefFromCode } from '../src/scripts/srai-tracker.ts';

function createMarketingMockD1() {
  const donations: Record<string, unknown>[] = [
    {
      billplz_bill_id: 'b_paid_1',
      status: 'paid',
      donation_sen: 20000,
      fee_tip_sen: 150,
      total_sen: 20150,
      donor_name: 'Ahmad Firdaus',
      display_name: 'Ahmad F.',
      paid_at: '2026-12-25T10:00:00.000Z',
    },
  ];
  const manuals: {
    site_key: 'danasrai' | 'muzakki';
    amount_sen: number;
    display_name: string;
    show_in_feed: number;
    received_at: string;
  }[] = [
    // Valid post-cutoff danasrai manual donation (+RM 1,000)
    {
      site_key: 'danasrai',
      amount_sen: 100000,
      display_name: 'Wakaf Keluarga',
      show_in_feed: 1,
      received_at: '2026-12-26T04:00:00.000Z',
    },
    // Pre-cutoff danasrai manual donation (MUST be excluded from delta)
    {
      site_key: 'danasrai',
      amount_sen: 500000,
      display_name: 'Lama Sebelum Cutoff',
      show_in_feed: 0,
      received_at: '2026-12-10T00:00:00.000Z',
    },
    // Muzakki Zakat manual collection (MUST NEVER contaminate danasrai collected_rm or feed!)
    {
      site_key: 'muzakki',
      amount_sen: 900000,
      display_name: 'Zakat Perniagaan',
      show_in_feed: 1,
      received_at: '2026-12-27T01:00:00.000Z',
    },
  ];
  const funnelEvents: { sql: string; args: unknown[] }[] = [];

  const db = {
    donations,
    funnelEvents,
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...params: unknown[]) {
          args = params;
          return stmt;
        },
        async all() {
          if (sql.includes('FROM site_configs')) {
            return {
              results: [
                { config_key: 'base_collected_rm', config_value: '4000000' },
                { config_key: 'base_cutoff_iso', config_value: '2026-12-22T00:00:00+08:00' },
                { config_key: 'target_rm', config_value: '7250000' },
                { config_key: 'banner_active', config_value: 'true' },
                { config_key: 'banner_text', config_value: 'Kempen D1 Live' },
              ],
            };
          }
          if (sql.includes('UNION ALL') || sql.includes('FROM donations')) {
            const feed = [
              ...donations
                .filter((d) => d.status === 'paid' && d.paid_at)
                .map((d) => ({
                  display_name: d.display_name as string,
                  donation_sen: d.donation_sen as number,
                  paid_at: d.paid_at as string,
                })),
              ...manuals
                .filter((m) => m.site_key === 'danasrai' && m.show_in_feed === 1)
                .map((m) => ({
                  display_name: m.display_name,
                  donation_sen: m.amount_sen,
                  paid_at: m.received_at,
                })),
            ].sort((a, b) => (b.paid_at > a.paid_at ? 1 : -1));
            return { results: feed };
          }
          return { results: [] };
        },
        async first() {
          if (sql.includes('FROM tracking_configs')) {
            return {
              google_ads_id: 'AW-17929551951',
              google_ads_conv_primary: 'PaidConv_01',
              google_ads_conv_secondary: 'ManualLead_02',
              ga4_measurement_id: 'G-DANASRAI01',
              meta_pixel_id: null,
              tiktok_pixel_id: null,
              google_ads_enabled: 1,
              ga4_enabled: 1,
              meta_enabled: 0,
              tiktok_enabled: 0,
            };
          }
          if (sql.includes('FROM campaigns')) {
            const [code] = args as [string];
            if (code === 'k27a') {
              return {
                utm_source: 'whatsapp_mycircle',
                utm_medium: 'referral',
                utm_campaign: 'mycircle_ramadan',
                utm_content: 'circle_guru',
              };
            }
            return null;
          }
          if (sql.includes('FROM donations') && sql.includes('SUM(donation_sen)')) {
            const [cutoff] = args as [string];
            const valid = donations.filter(
              (d) => d.status === 'paid' && typeof d.paid_at === 'string' && d.paid_at >= cutoff,
            );
            return {
              delta_sen: valid.reduce((s, d) => s + Number(d.donation_sen), 0),
              donor_count: valid.length,
            };
          }
          if (sql.includes('FROM manual_collections') && sql.includes('SUM(amount_sen)')) {
            assert.equal(
              sql.includes("site_key = 'danasrai'"),
              true,
              'Manual delta query MUST filter site_key = danasrai',
            );
            const [cutoff] = args as [string];
            const valid = manuals.filter(
              (m) => m.site_key === 'danasrai' && m.received_at >= cutoff,
            );
            return {
              manual_sen: valid.reduce((s, m) => s + m.amount_sen, 0),
              manual_count: valid.length,
            };
          }
          return null;
        },
        async run() {
          if (sql.includes('INSERT INTO donations')) {
            donations.push({ sql, args });
            return { success: true, meta: { changes: 1 } };
          }
          if (sql.includes('INSERT INTO funnel_daily_stats')) {
            funnelEvents.push({ sql, args });
            return { success: true, meta: { changes: 1 } };
          }
          return { success: true, meta: { changes: 1 } };
        },
      };
      return stmt;
    },
  };

  return db;
}

const noopCtx = {
  waitUntil() {},
  passThroughOnException() {},
  props: {},
} as unknown as ExecutionContext;

test('Review Focus #1 & #2: /api/stats reads D1 config/tracking, includes post-cutoff danasrai manuals, and excludes muzakki zakat & pre-cutoff manuals', async () => {
  const mockDb = createMarketingMockD1();
  const worker = createWorkerHandler({
    now: () => new Date('2026-12-29T08:00:00.000Z'),
  });
  const env: Env = {
    DB: mockDb as unknown as D1Database,
    ASSETS: { fetch: async () => new Response('ok') } as unknown as Fetcher,
  };

  const res = await worker.fetch!(new Request('https://infaq.danasrai.com/api/stats'), env, noopCtx);
  assert.equal(res.status, 200);
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.source, 'd1');
  // Base 4,000,000 + Billplz RM200 + Manual danasrai post-cutoff RM1,000 = 4,001,200 (excludes RM5,000 pre-cutoff & RM9,000 muzakki!)
  assert.equal(body.collected_rm, 4001200);
  assert.equal(body.manual_delta_rm, 1000);
  assert.equal(body.banner_text, 'Kempen D1 Live');
  const tracking = body.tracking as Record<string, unknown>;
  assert.equal(tracking.google_ads_id, 'AW-17929551951');
  assert.equal(tracking.ga4_measurement_id, 'G-DANASRAI01');

  const supporters = body.supporters as { display_name: string }[];
  assert.equal(supporters.some((s) => s.display_name === 'Wakaf Keluarga'), true);
  assert.equal(supporters.some((s) => s.display_name === 'Zakat Perniagaan'), false);
});

test('POST /api/donate enriches campaign_code attribution from campaigns table and logs bill_created funnel event', async () => {
  const mockDb = createMarketingMockD1();
  const worker = createWorkerHandler({
    now: () => new Date('2026-12-29T08:00:00.000Z'),
    fetchImpl: (async () =>
      new Response(JSON.stringify({ id: 'bill_99', url: 'https://www.billplz-sandbox.com/bills/bill_99' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })) as typeof fetch,
  });
  const env: Env = {
    DB: mockDb as unknown as D1Database,
    ASSETS: { fetch: async () => new Response('ok') } as unknown as Fetcher,
    BILLPLZ_API_KEY: 'key_test',
    BILLPLZ_COLLECTION_ID: 'col_test',
    BILLPLZ_X_SIGNATURE_KEY: 'xsig_test',
  };

  const res = await worker.fetch!(
    new Request('https://infaq.danasrai.com/api/donate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        donation_rm: 200,
        donor_name: 'Siti Aminah',
        donor_phone: '0123456789',
        attribution: { campaign_code: 'k27a' },
      }),
    }),
    env,
    noopCtx,
  );
  assert.equal(res.status, 200);
  const inserted = mockDb.donations[1] as { args: unknown[] };
  assert.equal(inserted.args.includes('k27a'), true);
  assert.equal(inserted.args.includes('whatsapp_mycircle'), true);
  assert.equal(inserted.args.includes('mycircle_ramadan'), true);
  assert.equal(mockDb.funnelEvents.some((e) => e.args.includes('bill_created')), true);
});

test('POST /api/track records allowed funnel steps and rejects unknown event names', async () => {
  const mockDb = createMarketingMockD1();
  const worker = createWorkerHandler({
    now: () => new Date('2026-12-29T08:00:00.000Z'),
  });
  const env: Env = {
    DB: mockDb as unknown as D1Database,
    ASSETS: { fetch: async () => new Response('ok') } as unknown as Fetcher,
  };

  const okRes = await worker.fetch!(
    new Request('https://infaq.danasrai.com/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://infaq.danasrai.com' },
      body: JSON.stringify({
        event_name: 'select_amount',
        meta_key: 'lot_200',
        attribution: { campaign_code: 'k27a' },
      }),
    }),
    env,
    noopCtx,
  );
  assert.equal(okRes.status, 204);
  assert.equal(mockDb.funnelEvents.length, 1);

  const badRes = await worker.fetch!(
    new Request('https://infaq.danasrai.com/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: 'https://infaq.danasrai.com' },
      body: JSON.stringify({ event_name: 'drop_database' }),
    }),
    env,
    noopCtx,
  );
  assert.equal(badRes.status, 400);
});

test('Review Focus #3: buildCleanBrowserUrl strips ?s=/utm_*/gclid while preserving Billplz signed receipt params', () => {
  const res = buildCleanBrowserUrl(
    'https://infaq.danasrai.com/terima-kasih?billplz%5Bid%5D=abc12&billplz%5Bpaid%5D=true&billplz%5Bx_signature%5D=sig99&s=k27a&utm_source=whatsapp&gclid=testGclid123',
  );
  assert.equal(res.captured?.campaign_code, 'k27a');
  assert.equal(res.captured?.utm_source, 'whatsapp');
  assert.equal(res.captured?.gclid, 'testGclid123');
  assert.equal(res.cleanHref.includes('billplz%5Bid%5D=abc12') || res.cleanHref.includes('billplz[id]=abc12'), true);
  assert.equal(res.cleanHref.includes('sig99'), true);
  assert.equal(res.cleanHref.includes('s=k27a'), false);
  assert.equal(res.cleanHref.includes('gclid='), false);

  assert.equal(
    appendNeutralFormRefFromCode('Assalamualaikum PIC SRAI', 'k27a'),
    'Assalamualaikum PIC SRAI\n(Borang Web #K27A)',
  );
  assert.equal(appendNeutralFormRefFromCode('Assalamualaikum PIC SRAI', null), 'Assalamualaikum PIC SRAI');
});

test('Final Review Fix #4, #10 & #13: D1 google_ads_enabled=0 overrides legacy env.GOOGLE_ADS_ID, buildCleanBrowserUrl sets removedAny=false when no marketing params exist, and _headers includes regional GA4 connect-src', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { fileURLToPath } = await import('node:url');

  // #10: removedAny must be false when only billplz[...] params exist so replaceState never touches receipt URLs
  const receiptOnly = buildCleanBrowserUrl(
    'https://infaq.danasrai.com/terima-kasih?billplz[id]=abc&billplz[paid]=true&billplz[x_signature]=sig1',
  ) as { cleanHref: string; removedAny?: boolean };
  assert.equal(receiptOnly.removedAny, false);

  const withUtm = buildCleanBrowserUrl(
    'https://infaq.danasrai.com/terima-kasih?billplz[id]=abc&s=k27a',
  ) as { cleanHref: string; removedAny?: boolean };
  assert.equal(withUtm.removedAny, true);

  // #4: D1 row with google_ads_enabled = 0 MUST NOT fall back to env.GOOGLE_ADS_ID
  const dbWithDisabledAds = {
    prepare(sql: string) {
      return {
        bind() {
          return this;
        },
        async all() {
          if (sql.includes('FROM site_configs')) {
            return { results: [{ config_key: 'target_rm', config_value: '7250000' }] };
          }
          return { results: [] };
        },
        async first() {
          if (sql.includes('FROM tracking_configs')) {
            return {
              google_ads_id: 'AW-17929551951',
              google_ads_conv_primary: 'OldConvLabel',
              google_ads_conv_secondary: null,
              ga4_measurement_id: null,
              meta_pixel_id: null,
              tiktok_pixel_id: null,
              google_ads_enabled: 0,
              ga4_enabled: 0,
              meta_enabled: 0,
              tiktok_enabled: 0,
            };
          }
          return { delta_sen: 0, donor_count: 0, manual_sen: 0, manual_count: 0 };
        },
      };
    },
  } as unknown as D1Database;

  const worker = createWorkerHandler();
  const res = await worker.fetch!(
    new Request('https://infaq.danasrai.com/api/stats'),
    {
      DB: dbWithDisabledAds,
      ASSETS: { fetch: async () => new Response('ok') } as unknown as Fetcher,
      GOOGLE_ADS_ID: 'AW-17929551951',
      GOOGLE_ADS_CONVERSION_LABEL: 'LegacySecretLabel',
    },
    noopCtx,
  );
  const body = (await res.json()) as { tracking: { google_ads_id: string | null } };
  assert.equal(body.tracking.google_ads_id, null);

  // #13: regional GA4 connect-src hosts
  const headersPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', '_headers');
  const headersText = fs.readFileSync(headersPath, 'utf8');
  assert.equal(headersText.includes('https://analytics.google.com'), true);
  assert.equal(headersText.includes('https://stats.g.doubleclick.net'), true);
});
