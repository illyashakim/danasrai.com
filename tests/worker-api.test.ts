import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { D1Database, ExecutionContext, Fetcher } from '@cloudflare/workers-types';
import {
  buildCallbackSignatureSource,
  buildRedirectSignatureSource,
  computeHmacSha256Hex,
} from '../src/lib/billplz.ts';
import type { DonationRecord } from '../src/lib/donations-repo.ts';
import { createWorkerHandler } from '../src/worker.ts';
import type { Env } from '../src/env.d.ts';

function createMockD1() {
  const rows = new Map<string, DonationRecord>();

  const db = {
    rows,
    prepare(sql: string) {
      let args: unknown[] = [];
      const stmt = {
        bind(...params: unknown[]) {
          args = params;
          return stmt;
        },
        async run() {
          if (sql.includes('INSERT INTO donations')) {
            const [
              billplz_bill_id,
              status,
              donation_sen,
              fee_tip_sen,
              total_sen,
              donor_name,
              display_name,
              is_anonymous,
              donor_email,
              donor_phone,
              niat_type,
              niat_name,
              billplz_url,
              created_at,
            ] = args as [
              string,
              'pending' | 'paid' | 'failed',
              number,
              number,
              number,
              string,
              string,
              number,
              string | null,
              string | null,
              'self' | 'arwah_parent',
              string | null,
              string | null,
              string,
            ];
            rows.set(billplz_bill_id, {
              billplz_bill_id,
              status,
              donation_sen,
              fee_tip_sen,
              total_sen,
              donor_name,
              display_name,
              is_anonymous,
              donor_email,
              donor_phone,
              niat_type,
              niat_name,
              billplz_url,
              created_at,
              paid_at: null,
              gas_logged_at: null,
            });
            return { success: true, meta: { changes: 1 } };
          }
          if (sql.includes("SET status = 'paid'")) {
            const [paid_at, billId] = args as [string, string];
            const row = rows.get(billId);
            if (!row || row.status === 'paid') {
              return { success: true, meta: { changes: 0 } };
            }
            row.status = 'paid';
            row.paid_at = paid_at;
            return { success: true, meta: { changes: 1 } };
          }
          if (sql.includes("SET status = 'failed'")) {
            const [billId] = args as [string];
            const row = rows.get(billId);
            if (!row || row.status === 'paid') {
              return { success: true, meta: { changes: 0 } };
            }
            row.status = 'failed';
            return { success: true, meta: { changes: 1 } };
          }
          if (sql.includes('SET gas_logged_at = ?')) {
            const [loggedAt, billId] = args as [string, string];
            const row = rows.get(billId);
            if (row) row.gas_logged_at = loggedAt;
            return { success: true, meta: { changes: row ? 1 : 0 } };
          }
          throw new Error(`Unhandled SQL run: ${sql}`);
        },
        async first() {
          if (sql.includes('SUM(donation_sen)')) {
            const [cutoffUtc] = args as [string];
            let sum = 0;
            let count = 0;
            for (const row of rows.values()) {
              if (row.status === 'paid' && row.paid_at && row.paid_at >= cutoffUtc) {
                sum += row.donation_sen;
                count += 1;
              }
            }
            return { delta_sen: sum, donor_count: count };
          }
          if (sql.includes('WHERE billplz_bill_id = ?')) {
            const [billId] = args as [string];
            return rows.get(billId) ?? null;
          }
          throw new Error(`Unhandled SQL first: ${sql}`);
        },
        async all() {
          if (sql.includes('SELECT display_name, donation_sen, paid_at')) {
            const paid = [...rows.values()]
              .filter((r) => r.status === 'paid' && r.paid_at)
              .sort((a, b) => (b.paid_at! > a.paid_at! ? 1 : -1))
              .slice(0, 20)
              .map((r) => ({
                display_name: r.display_name,
                donation_sen: r.donation_sen,
                paid_at: r.paid_at!,
              }));
            return { results: paid };
          }
          throw new Error(`Unhandled SQL all: ${sql}`);
        },
      };
      return stmt;
    },
  };
  return db;
}

function createMockCtx() {
  const pending: Promise<unknown>[] = [];
  const ctx = {
    waitUntil(promise: Promise<unknown>) {
      pending.push(promise);
    },
    passThroughOnException() {},
    props: {},
  } as unknown as ExecutionContext;
  return {
    ctx,
    async flush() {
      await Promise.allSettled(pending);
    },
  };
}

function createBaseEnv(db: ReturnType<typeof createMockD1>, overrides: Partial<Env> = {}): Env {
  return {
    ASSETS: { fetch: async () => new Response('static', { status: 200 }) } as unknown as Fetcher,
    DB: db as unknown as D1Database,
    BILLPLZ_ENV: 'sandbox',
    BILLPLZ_API_KEY: 'api_secret',
    BILLPLZ_COLLECTION_ID: 'col_srai',
    BILLPLZ_X_SIGNATURE_KEY: 'xsig_secret',
    GOOGLE_ADS_ID: 'AW-17929551951',
    GOOGLE_ADS_CONVERSION_LABEL: 'ConvLbl123',
    GAS_LOG_WEBHOOK_URL: 'https://script.google.com/macros/s/demo/exec',
    GAS_LOG_SECRET: 'gas_secret',
    ...overrides,
  };
}

describe('Worker API: stats, donate, callback idempotency, receipt race condition & GAS', () => {
  it('GET /api/stats adds only paid D1 rows >= cutoff and never leaks donor PII (Review Focus #4 & #5)', async () => {
    const db = createMockD1();
    db.rows.set('bill_old', {
      billplz_bill_id: 'bill_old',
      status: 'paid',
      donation_sen: 10000,
      fee_tip_sen: 0,
      total_sen: 10000,
      donor_name: 'Old Donor Full',
      display_name: 'Old D.',
      is_anonymous: 0,
      donor_email: 'old@example.com',
      donor_phone: '60120000000',
      niat_type: 'arwah_parent',
      niat_name: 'Arwah Rahsia',
      billplz_url: null,
      created_at: '2026-12-20T01:00:00.000Z',
      paid_at: '2026-12-20T01:05:00.000Z', // before default cutoff 2026-12-21T16:00:00.000Z
      gas_logged_at: null,
    });
    db.rows.set('bill_new', {
      billplz_bill_id: 'bill_new',
      status: 'paid',
      donation_sen: 20000,
      fee_tip_sen: 150,
      total_sen: 20150,
      donor_name: 'Ahmad Faisal Secret',
      display_name: 'Ahmad F.',
      is_anonymous: 0,
      donor_email: 'ahmad@example.com',
      donor_phone: '60123456789',
      niat_type: 'arwah_parent',
      niat_name: 'Allahyarham Hj. Ali',
      billplz_url: null,
      created_at: '2026-12-22T01:00:00.000Z',
      paid_at: '2026-12-22T01:05:00.000Z', // after cutoff
      gas_logged_at: null,
    });

    const worker = createWorkerHandler({ now: () => new Date('2026-12-22T08:00:00.000Z') });
    const env = createBaseEnv(db);
    const { ctx } = createMockCtx();
    const res = await worker.fetch!(new Request('https://infaq.danasrai.com/api/stats'), env, ctx);

    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    // 4016613.76 + 200.00 (core donation_sen only, excludes fee_tip_sen and bill_old)
    assert.equal(body.collected_rm, 4016813.76);
    assert.equal(body.billplz_delta_rm, 200);
    const supporters = body.supporters as Array<Record<string, unknown>>;
    assert.equal(supporters.length, 2);
    assert.equal(supporters[0].display_name, 'Ahmad F.');
    assert.equal(supporters[0].donor_name, undefined);
    assert.equal(supporters[0].donor_email, undefined);
    assert.equal(supporters[0].donor_phone, undefined);
    assert.equal(supporters[0].niat_name, undefined);
    assert.equal(supporters[0].billplz_bill_id, undefined);
  });

  it('POST /api/donate validates input, creates Billplz bill, inserts pending row, and returns checkout_url', async () => {
    const db = createMockD1();
    const mockFetch: typeof fetch = async (input) => {
      assert.equal(String(input), 'https://www.billplz-sandbox.com/api/v3/bills');
      return new Response(
        JSON.stringify({
          id: 'bill_live_1',
          collection_id: 'col_srai',
          paid: false,
          state: 'due',
          amount: 20150,
          paid_amount: 0,
          url: 'https://www.billplz-sandbox.com/bills/bill_live_1',
          paid_at: null,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const worker = createWorkerHandler({ fetchImpl: mockFetch });
    const env = createBaseEnv(db);
    const { ctx } = createMockCtx();

    const badRes = await worker.fetch!(
      new Request('https://infaq.danasrai.com/api/donate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ donation_rm: 5, donor_name: 'Ali', donor_email: 'a@b.co' }),
      }),
      env,
      ctx,
    );
    assert.equal(badRes.status, 400);

    const okRes = await worker.fetch!(
      new Request('https://infaq.danasrai.com/api/donate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          donation_rm: 200,
          cover_fpx_fee: true,
          donor_name: 'Ahmad Faisal',
          donor_email: 'ahmad@example.com',
          donor_phone: '012-345 6789',
          is_anonymous: false,
          niat_type: 'arwah_parent',
          niat_name: 'Allahyarham Hj. Ismail',
        }),
      }),
      env,
      ctx,
    );
    assert.equal(okRes.status, 200);
    const data = (await okRes.json()) as { checkout_url: string };
    assert.equal(data.checkout_url, 'https://www.billplz-sandbox.com/bills/bill_live_1');
    assert.equal(db.rows.get('bill_live_1')?.status, 'pending');
    assert.equal(db.rows.get('bill_live_1')?.niat_name, 'Allahyarham Hj. Ismail');
  });

  it('POST /api/billplz/callback rejects invalid signature, updates idempotently, and logs GAS once (Review Focus #2)', async () => {
    const db = createMockD1();
    db.rows.set('bill_cb_1', {
      billplz_bill_id: 'bill_cb_1',
      status: 'pending',
      donation_sen: 20000,
      fee_tip_sen: 150,
      total_sen: 20150,
      donor_name: 'Siti Aminah',
      display_name: 'Siti A.',
      is_anonymous: 0,
      donor_email: 'siti@example.com',
      donor_phone: null,
      niat_type: 'arwah_parent',
      niat_name: 'Arwah Bonda',
      billplz_url: 'https://www.billplz-sandbox.com/bills/bill_cb_1',
      created_at: '2026-12-22T02:00:00.000Z',
      paid_at: null,
      gas_logged_at: null,
    });

    let gasCalls = 0;
    const mockFetch: typeof fetch = async (input) => {
      if (String(input).includes('script.google.com')) {
        gasCalls += 1;
        return new Response(JSON.stringify({ ok: true }), { status: 200 });
      }
      throw new Error(`Unexpected fetch: ${String(input)}`);
    };

    const worker = createWorkerHandler({ fetchImpl: mockFetch });
    const env = createBaseEnv(db);

    const fields: Record<string, string> = {
      id: 'bill_cb_1',
      collection_id: 'col_srai',
      paid: 'true',
      state: 'paid',
      amount: '20150',
      paid_amount: '20150',
      paid_at: '2026-12-22 15:00:00 +0800',
    };

    // Tampered signature -> 403
    const badForm = new URLSearchParams({ ...fields, x_signature: 'deadbeef' });
    const badCtx = createMockCtx();
    const res403 = await worker.fetch!(
      new Request('https://infaq.danasrai.com/api/billplz/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: badForm.toString(),
      }),
      env,
      badCtx.ctx,
    );
    assert.equal(res403.status, 403);
    assert.equal(db.rows.get('bill_cb_1')?.status, 'pending');

    // Valid signature -> 200 + paid + GAS called once
    const sig = await computeHmacSha256Hex(buildCallbackSignatureSource(fields), 'xsig_secret');
    const validForm = new URLSearchParams({ ...fields, x_signature: sig });
    const ctx1 = createMockCtx();
    const res1 = await worker.fetch!(
      new Request('https://infaq.danasrai.com/api/billplz/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: validForm.toString(),
      }),
      env,
      ctx1.ctx,
    );
    await ctx1.flush();
    assert.equal(res1.status, 200);
    assert.equal(db.rows.get('bill_cb_1')?.status, 'paid');
    assert.equal(gasCalls, 1);

    // Duplicate callback retry -> 200 + GAS NOT called again
    const ctx2 = createMockCtx();
    const res2 = await worker.fetch!(
      new Request('https://infaq.danasrai.com/api/billplz/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: validForm.toString(),
      }),
      env,
      ctx2.ctx,
    );
    await ctx2.flush();
    assert.equal(res2.status, 200);
    assert.equal(gasCalls, 1);
  });

  it('GET /api/receipt resolves callback race via Billplz API, rejects bad signature, and isolates GAS errors', async () => {
    const db = createMockD1();
    db.rows.set('bill_race_1', {
      billplz_bill_id: 'bill_race_1',
      status: 'pending',
      donation_sen: 10000,
      fee_tip_sen: 0,
      total_sen: 10000,
      donor_name: 'Zainal Abidin',
      display_name: 'Zainal A.',
      is_anonymous: 0,
      donor_email: 'zainal@example.com',
      donor_phone: null,
      niat_type: 'arwah_parent',
      niat_name: 'Allahyarham Ayahanda',
      billplz_url: 'https://www.billplz-sandbox.com/bills/bill_race_1',
      created_at: '2026-12-22T03:00:00.000Z',
      paid_at: null,
      gas_logged_at: null,
    });

    let billplzLookupCalls = 0;
    let gasAttempts = 0;
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('/api/v3/bills/bill_race_1')) {
        billplzLookupCalls += 1;
        return new Response(
          JSON.stringify({
            id: 'bill_race_1',
            collection_id: 'col_srai',
            paid: true,
            state: 'paid',
            amount: 10000,
            paid_amount: 10000,
            url: 'https://www.billplz-sandbox.com/bills/bill_race_1',
            paid_at: '2026-12-22 16:00:00 +0800',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('script.google.com')) {
        gasAttempts += 1;
        return new Response('Internal Server Error', { status: 500 });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const worker = createWorkerHandler({ fetchImpl: mockFetch });
    const env = createBaseEnv(db);

    const paidAt = '2026-12-22 16:00:00 +0800';
    // Bad signature -> 403
    const badCtx = createMockCtx();
    const res403 = await worker.fetch!(
      new Request(
        `https://infaq.danasrai.com/api/receipt?billplz[id]=bill_race_1&billplz[paid]=true&billplz[paid_at]=${encodeURIComponent(paidAt)}&billplz[x_signature]=wrong`,
      ),
      env,
      badCtx.ctx,
    );
    assert.equal(res403.status, 403);

    // Valid redirect signature before callback arrives -> verifies via Billplz API & marks paid
    const sig = await computeHmacSha256Hex(
      buildRedirectSignatureSource({ id: 'bill_race_1', paid_at: paidAt, paid: 'true' }),
      'xsig_secret',
    );
    const okCtx = createMockCtx();
    const resOk = await worker.fetch!(
      new Request(
        `https://infaq.danasrai.com/api/receipt?billplz[id]=bill_race_1&billplz[paid]=true&billplz[paid_at]=${encodeURIComponent(paidAt)}&billplz[x_signature]=${sig}`,
      ),
      env,
      okCtx.ctx,
    );
    await okCtx.flush();

    assert.equal(resOk.status, 200);
    assert.equal(billplzLookupCalls, 1);
    assert.equal(gasAttempts, 1); // GAS 500 isolated, did not break receipt
    const receipt = (await resOk.json()) as Record<string, unknown>;
    assert.equal(receipt.status, 'paid');
    assert.equal(receipt.donation_rm, 100);
    assert.equal(receipt.niat_name, 'Allahyarham Ayahanda');
    assert.equal(receipt.ads_conversion_send_to, 'AW-17929551951/ConvLbl123');
    assert.equal(db.rows.get('bill_race_1')?.status, 'paid');

    // Late callback arrives afterward -> idempotent, does NOT re-trigger GAS
    const cbFields: Record<string, string> = {
      id: 'bill_race_1',
      paid: 'true',
      paid_at: paidAt,
    };
    const cbSig = await computeHmacSha256Hex(buildCallbackSignatureSource(cbFields), 'xsig_secret');
    const cbCtx = createMockCtx();
    const cbRes = await worker.fetch!(
      new Request('https://infaq.danasrai.com/api/billplz/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ ...cbFields, x_signature: cbSig }).toString(),
      }),
      env,
      cbCtx.ctx,
    );
    await cbCtx.flush();
    assert.equal(cbRes.status, 200);
    assert.equal(gasAttempts, 1);
  });

  it('Final Review fixes: fail-closed DB/X-Sig, collection/amount verification, failed->paid receipt race, and GAS HTTP 200 ok:false', async () => {
    const db = createMockD1();
    const workerNoDb = createWorkerHandler();
    const noDbEnv = createBaseEnv(db, { DB: undefined as unknown as D1Database });
    const ctxNoDb = createMockCtx();

    // Fail-closed POST /api/donate when DB missing -> 503
    const donateNoDb = await workerNoDb.fetch!(
      new Request('https://infaq.danasrai.com/api/donate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ donation_rm: 50, donor_name: 'Ali', donor_email: 'a@b.co' }),
      }),
      noDbEnv,
      ctxNoDb.ctx,
    );
    assert.equal(donateNoDb.status, 503);

    // Fail-closed POST /api/donate when BILLPLZ_X_SIGNATURE_KEY missing -> 503
    const noSigEnv = createBaseEnv(db, { BILLPLZ_X_SIGNATURE_KEY: '' });
    const donateNoSig = await workerNoDb.fetch!(
      new Request('https://infaq.danasrai.com/api/donate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ donation_rm: 50, donor_name: 'Ali', donor_email: 'a@b.co' }),
      }),
      noSigEnv,
      ctxNoDb.ctx,
    );
    assert.equal(donateNoSig.status, 503);

    // Fail-closed callback when collection_id mismatches -> 403
    db.rows.set('bill_retry_1', {
      billplz_bill_id: 'bill_retry_1',
      status: 'failed',
      donation_sen: 20000,
      fee_tip_sen: 0,
      total_sen: 20000,
      donor_name: 'Farah Nadia',
      display_name: 'Farah N.',
      is_anonymous: 0,
      donor_email: 'farah@example.com',
      donor_phone: null,
      niat_type: 'self',
      niat_name: null,
      billplz_url: 'https://www.billplz-sandbox.com/bills/bill_retry_1',
      created_at: '2026-12-22T04:00:00.000Z',
      paid_at: null,
      gas_logged_at: null,
    });

    const wrongColFields: Record<string, string> = {
      id: 'bill_retry_1',
      collection_id: 'col_other_merchant',
      paid: 'true',
      amount: '20000',
      paid_amount: '20000',
      paid_at: '2026-12-22 17:00:00 +0800',
    };
    const wrongColSig = await computeHmacSha256Hex(buildCallbackSignatureSource(wrongColFields), 'xsig_secret');
    const env = createBaseEnv(db);
    const wrongColRes = await workerNoDb.fetch!(
      new Request('https://infaq.danasrai.com/api/billplz/callback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ ...wrongColFields, x_signature: wrongColSig }).toString(),
      }),
      env,
      createMockCtx().ctx,
    );
    assert.equal(wrongColRes.status, 403);
    assert.equal(db.rows.get('bill_retry_1')?.status, 'failed');

    // failed -> paid reconciliation on /api/receipt + GAS HTTP 200 { ok: false } must NOT stamp gas_logged_at
    const mockFetch: typeof fetch = async (input) => {
      const url = String(input);
      if (url.includes('/api/v3/bills/bill_retry_1')) {
        return new Response(
          JSON.stringify({
            id: 'bill_retry_1',
            collection_id: 'col_srai',
            paid: true,
            state: 'paid',
            amount: 20000,
            paid_amount: 20000,
            url: 'https://www.billplz-sandbox.com/bills/bill_retry_1',
            paid_at: '2026-12-22 17:05:00 +0800',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.includes('script.google.com')) {
        // Apps Script returns HTTP 200 even on auth failure!
        return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), { status: 200 });
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const worker = createWorkerHandler({ fetchImpl: mockFetch });
    const paidAt = '2026-12-22 17:05:00 +0800';
    const redirSig = await computeHmacSha256Hex(
      buildRedirectSignatureSource({ id: 'bill_retry_1', paid_at: paidAt, paid: 'true' }),
      'xsig_secret',
    );
    const ctxRetry = createMockCtx();
    const retryRes = await worker.fetch!(
      new Request(
        `https://infaq.danasrai.com/api/receipt?billplz[id]=bill_retry_1&billplz[paid]=true&billplz[paid_at]=${encodeURIComponent(paidAt)}&billplz[x_signature]=${redirSig}`,
      ),
      env,
      ctxRetry.ctx,
    );
    await ctxRetry.flush();
    assert.equal(retryRes.status, 200);
    const body = (await retryRes.json()) as Record<string, unknown>;
    assert.equal(body.status, 'paid');
    assert.equal(db.rows.get('bill_retry_1')?.status, 'paid');
    assert.equal(db.rows.get('bill_retry_1')?.gas_logged_at, null);
  });
});
