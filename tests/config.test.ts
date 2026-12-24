import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CAMPAIGN_CONFIG,
  isAllowedGoogleRedirectUrl,
  isAllowedGoogleSheetUrl,
  parseAndSanitizeConfigCsv,
  toUtcIso,
} from '../src/lib/config.ts';

describe('config & anti-SSRF', () => {
  it('allows only HTTPS docs.google.com/spreadsheets URLs', () => {
    assert.equal(isAllowedGoogleSheetUrl('https://docs.google.com/spreadsheets/d/abc/pub?output=csv'), true);
    assert.equal(isAllowedGoogleSheetUrl('http://docs.google.com/spreadsheets/d/abc/pub?output=csv'), false);
    assert.equal(isAllowedGoogleSheetUrl('https://evil.example/spreadsheets/d/abc'), false);
    assert.equal(isAllowedGoogleSheetUrl('https://169.254.169.254/latest/meta-data/'), false);
  });

  it('allows redirects only to Google Sheets or googleusercontent hosts', () => {
    assert.equal(isAllowedGoogleRedirectUrl('https://doc-0c-4s-sheets.googleusercontent.com/pub/abc'), true);
    assert.equal(isAllowedGoogleRedirectUrl('https://googleusercontent.com.evil.com/x'), false);
  });

  it('normalizes MYT +08:00 and UTC cutoff timestamps and rejects timezone-less or rollover dates (Review Focus #4)', () => {
    assert.equal(toUtcIso('2026-12-22T00:00:00+08:00'), '2026-12-21T16:00:00.000Z');
    assert.equal(toUtcIso('2026-12-22T08:30:00Z'), '2026-12-22T08:30:00.000Z');
    assert.equal(toUtcIso('2026-12-22 00:00:00'), null);
    assert.equal(toUtcIso('2026-12-22'), null);
    assert.equal(toUtcIso('2026-02-30T00:00:00+08:00'), null);
    assert.equal(toUtcIso('not-a-date'), null);
  });

  it('parses valid CSV values and falls back on out-of-range or poisoned rows', () => {
    const csv = [
      'key,value,penerangan',
      'base_collected_rm,"4,512,345.50",Jumlah asas',
      'base_cutoff_iso,2026-12-22T00:00:00+08:00,Tarikh mula',
      'target_rm,7250000,Sasaran',
      'physical_progress_pct,90,Siap',
      'lot_price_rm,200,Lot',
      'fpx_tip_rm,1.50,Tip',
      'banner_active,true,Aktif',
      'banner_text,"Kempen Jumaat\u0007 Berkat",Banner',
      'urgency_text,"85% siap, dana tinggal 2 bulan",Urgency',
      'last_updated_label,Disember 2026,Tarikh',
    ].join('\n');

    const cfg = parseAndSanitizeConfigCsv(csv);
    assert.equal(cfg.base_collected_rm, 4512345.5);
    assert.equal(cfg.base_cutoff_utc, '2026-12-21T16:00:00.000Z');
    assert.equal(cfg.physical_progress_pct, 90);
    assert.equal(cfg.banner_active, true);
    assert.equal(cfg.banner_text, 'Kempen Jumaat Berkat');

    const poisoned = parseAndSanitizeConfigCsv('key,value\nbase_collected_rm,-500\ntarget_rm,999999999999\nbase_cutoff_iso,invalid');
    assert.equal(poisoned.base_collected_rm, DEFAULT_CAMPAIGN_CONFIG.base_collected_rm);
    assert.equal(poisoned.target_rm, DEFAULT_CAMPAIGN_CONFIG.target_rm);
    assert.equal(poisoned.base_cutoff_utc, DEFAULT_CAMPAIGN_CONFIG.base_cutoff_utc);
  });
});
