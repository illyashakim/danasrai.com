import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCallbackSignatureSource,
  buildRedirectSignatureSource,
  computeHmacSha256Hex,
  createBillplzBill,
  fetchBillplzBill,
  getBillplzBaseUrl,
  parseBillplzTimestampToUtcIso,
  verifyCallbackSignature,
  verifyRedirectSignature,
} from '../src/lib/billplz.ts';

describe('Billplz API v3 & X-Signature (Review Focus #1 & #4)', () => {
  it('selects sandbox by default and production only when explicitly configured', () => {
    assert.equal(getBillplzBaseUrl('production'), 'https://www.billplz.com/api/v3');
    assert.equal(getBillplzBaseUrl('sandbox'), 'https://www.billplz-sandbox.com/api/v3');
    assert.equal(getBillplzBaseUrl(undefined), 'https://www.billplz-sandbox.com/api/v3');
  });

  it('verifies callback x_signature with unordered keys and empty fields, and rejects tampered payloads', async () => {
    const secret = 'S-test-x-signature-key';
    const fields: Record<string, string> = {
      url: 'https://www.billplz-sandbox.com/bills/abc123',
      paid: 'true',
      id: 'abc123',
      collection_id: 'col_1',
      amount: '20000',
      due_at: '',
      paid_at: '2026-12-22 15:30:00 +0800',
      state: 'paid',
    };
    const source = buildCallbackSignatureSource(fields);
    assert.equal(
      source,
      'amount20000|collection_idcol_1|due_at|idabc123|paidtrue|paid_at2026-12-22 15:30:00 +0800|statepaid|urlhttps://www.billplz-sandbox.com/bills/abc123',
    );
    const sig = await computeHmacSha256Hex(source, secret);
    assert.equal(await verifyCallbackSignature({ ...fields, x_signature: sig }, secret), true);
    assert.equal(await verifyCallbackSignature({ ...fields, amount: '1000', x_signature: sig }, secret), false);
    assert.equal(await verifyCallbackSignature({ ...fields }, secret), false);
  });

  it('verifies redirect x_signature in exact id|paid_at|paid order', async () => {
    const secret = 'S-test-x-signature-key';
    const source = buildRedirectSignatureSource({
      id: 'abc123',
      paid_at: '2026-12-22 15:30:00 +0800',
      paid: 'true',
    });
    assert.equal(source, 'billplzidabc123|billplzpaid_at2026-12-22 15:30:00 +0800|billplzpaidtrue');
    const sig = await computeHmacSha256Hex(source, secret);
    assert.equal(
      await verifyRedirectSignature(
        { id: 'abc123', paid_at: '2026-12-22 15:30:00 +0800', paid: 'true', x_signature: sig },
        secret,
      ),
      true,
    );
    assert.equal(
      await verifyRedirectSignature(
        { id: 'abc124', paid_at: '2026-12-22 15:30:00 +0800', paid: 'true', x_signature: sig },
        secret,
      ),
      false,
    );
  });

  it('parses Billplz timestamp format YYYY-MM-DD HH:mm:ss +0800 into UTC ISO-8601', () => {
    assert.equal(parseBillplzTimestampToUtcIso('2026-12-22 00:05:00 +0800'), '2026-12-21T16:05:00.000Z');
    assert.equal(parseBillplzTimestampToUtcIso('2026-12-22T08:00:00+08:00'), '2026-12-22T00:00:00.000Z');
    assert.equal(parseBillplzTimestampToUtcIso(''), null);
  });

  it('sends Basic Auth form payload to Billplz /bills endpoint and fetches bill status', async () => {
    let capturedUrl = '';
    let capturedAuth = '';
    let capturedBody = '';
    const mockFetch: typeof fetch = async (input, init) => {
      capturedUrl = String(input);
      capturedAuth = new Headers(init?.headers).get('Authorization') ?? '';
      capturedBody = String(init?.body ?? '');
      return new Response(
        JSON.stringify({
          id: 'bill_999',
          collection_id: 'col_1',
          paid: false,
          state: 'due',
          amount: 20150,
          paid_amount: 0,
          url: 'https://www.billplz-sandbox.com/bills/bill_999',
          paid_at: null,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    };

    const bill = await createBillplzBill(
      {
        collectionId: 'col_1',
        apiKey: 'secret_key',
        envMode: 'sandbox',
        amountSen: 20150,
        name: 'Ahmad Faisal',
        email: 'ahmad@example.com',
        mobile: null,
        description: 'Infaq Pembinaan SRAI Kulim',
        callbackUrl: 'https://infaq.danasrai.com/api/billplz/callback',
        redirectUrl: 'https://infaq.danasrai.com/terima-kasih',
      },
      mockFetch,
    );
    assert.equal(capturedUrl, 'https://www.billplz-sandbox.com/api/v3/bills');
    assert.equal(capturedAuth, `Basic ${btoa('secret_key:')}`);
    assert.match(capturedBody, /amount=20150/);
    assert.equal(bill.id, 'bill_999');

    const fetched = await fetchBillplzBill('bill_999', 'secret_key', 'sandbox', mockFetch);
    assert.equal(capturedUrl, 'https://www.billplz-sandbox.com/api/v3/bills/bill_999');
    assert.equal(fetched.id, 'bill_999');
  });
});
