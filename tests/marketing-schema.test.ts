import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateTrackingPublicConfig,
  sanitizeAttribution,
  getMytDateString,
  loadD1SiteConfigMap,
  loadD1TrackingConfig,
  resolveCampaignAttribution,
  recordFunnelEventD1,
} from '../src/lib/marketing.ts';
import { parseCampaignConfigFromMap, DEFAULT_CAMPAIGN_CONFIG } from '../src/lib/config.ts';

test('validateTrackingPublicConfig accepts official IDs and rejects XSS payloads', () => {
  const valid = validateTrackingPublicConfig({
    google_ads_id: 'AW-17929551951',
    google_ads_conv_primary: 'AbCdEf_123-xyz',
    google_ads_conv_secondary: null,
    ga4_measurement_id: 'G-1A2B3C4D5E',
    meta_pixel_id: '123456789012345',
    tiktok_pixel_id: 'C1A2B3C4D5E6F7G8H9',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.google_ads_id, 'AW-17929551951');
    assert.equal(valid.data.google_ads_conv_primary, 'AbCdEf_123-xyz');
    assert.equal(valid.data.google_ads_conv_secondary, null);
    assert.equal(valid.data.ga4_measurement_id, 'G-1A2B3C4D5E');
    assert.equal(valid.data.meta_pixel_id, '123456789012345');
    assert.equal(valid.data.tiktok_pixel_id, 'C1A2B3C4D5E6F7G8H9');
  }

  const xss = validateTrackingPublicConfig({
    google_ads_id: 'AW-123"><script>alert(1)</script>',
  });
  assert.equal(xss.ok, false);

  const badLabel = validateTrackingPublicConfig({
    google_ads_id: 'AW-17929551951',
    google_ads_conv_primary: 'https://evil.example/x.js',
  });
  assert.equal(badLabel.ok, false);
});

test('sanitizeAttribution normalizes neutral short code and strips URL paths from referrer_host', () => {
  const attr = sanitizeAttribution({
    campaign_code: ' K27A ',
    utm_source: 'whatsapp_mycircle',
    utm_medium: 'social',
    utm_campaign: 'ramadan_2027',
    gclid: 'EAIaIQobChMI_test123',
    referrer_host: 'https://www.google.com.my/search?q=wakaf+srai',
  });
  assert.equal(attr.campaign_code, 'k27a');
  assert.equal(attr.utm_source, 'whatsapp_mycircle');
  assert.equal(attr.utm_medium, 'social');
  assert.equal(attr.utm_campaign, 'ramadan_2027');
  assert.equal(attr.gclid, 'EAIaIQobChMI_test123');
  assert.equal(attr.referrer_host, 'www.google.com.my');

  const badCode = sanitizeAttribution({ campaign_code: 'cikgu ali!!' });
  assert.equal(badCode.campaign_code, null);
});

test('getMytDateString converts UTC late-night timestamp to +08:00 YYYY-MM-DD', () => {
  assert.equal(getMytDateString(new Date('2026-12-29T17:30:00.000Z')), '2026-12-30');
  assert.equal(getMytDateString(new Date('2026-12-29T15:59:59.000Z')), '2026-12-29');
});

test('parseCampaignConfigFromMap overrides defaults safely and validates base_cutoff_iso', () => {
  const cfg = parseCampaignConfigFromMap({
    base_collected_rm: '4100000.50',
    base_cutoff_iso: '2026-12-22T00:00:00+08:00',
    banner_active: 'true',
    banner_text: 'Kempen Ramadan SRAI',
  });
  assert.equal(cfg.base_collected_rm, 4100000.5);
  assert.equal(cfg.base_cutoff_utc, '2026-12-21T16:00:00.000Z');
  assert.equal(cfg.banner_active, true);
  assert.equal(cfg.banner_text, 'Kempen Ramadan SRAI');
  assert.equal(cfg.target_rm, DEFAULT_CAMPAIGN_CONFIG.target_rm);
});

test('D1 marketing helpers load configs, enrich campaign attribution, and upsert funnel stats', async () => {
  const executed: { sql: string; params: unknown[] }[] = [];
  const fakeDb = {
    prepare(sql: string) {
      return {
        bind(...params: unknown[]) {
          return {
            async all() {
              if (sql.includes('FROM site_configs')) {
                return {
                  results: [
                    { config_key: 'banner_active', config_value: 'true' },
                    { config_key: 'banner_text', config_value: 'Ramadan Mubarak' },
                  ],
                };
              }
              return { results: [] };
            },
            async first() {
              if (sql.includes('FROM tracking_configs')) {
                return {
                  google_ads_id: 'AW-17929551951',
                  google_ads_conv_primary: 'ConvLabel_01',
                  google_ads_conv_secondary: null,
                  ga4_measurement_id: 'G-ABCD1234',
                  meta_pixel_id: '123456789012345',
                  tiktok_pixel_id: null,
                  google_ads_enabled: 1,
                  ga4_enabled: 1,
                  meta_enabled: 0,
                  tiktok_enabled: 0,
                };
              }
              if (sql.includes('FROM campaigns')) {
                return {
                  code: 'k27a',
                  utm_source: 'whatsapp_mycircle',
                  utm_medium: 'referral',
                  utm_campaign: 'mycircle_ramadan',
                  utm_content: 'circle_04',
                };
              }
              return null;
            },
            async run() {
              executed.push({ sql, params });
              return { meta: { changes: 1 } };
            },
          };
        },
      };
    },
  } as unknown as import('@cloudflare/workers-types').D1Database;

  const map = await loadD1SiteConfigMap(fakeDb, 'danasrai');
  assert.deepEqual(map, { banner_active: 'true', banner_text: 'Ramadan Mubarak' });

  const tracking = await loadD1TrackingConfig(fakeDb, 'danasrai');
  assert.equal(tracking.google_ads_id, 'AW-17929551951');
  assert.equal(tracking.google_ads_conv_primary, 'ConvLabel_01');
  assert.equal(tracking.ga4_measurement_id, 'G-ABCD1234');
  assert.equal(tracking.meta_pixel_id, null); // meta_enabled = 0 -> null

  const enriched = await resolveCampaignAttribution(
    fakeDb,
    sanitizeAttribution({ campaign_code: 'k27a' }),
  );
  assert.equal(enriched.utm_source, 'whatsapp_mycircle');
  assert.equal(enriched.utm_campaign, 'mycircle_ramadan');

  await recordFunnelEventD1(
    fakeDb,
    'danasrai',
    'select_amount',
    'lot_200',
    0,
    enriched,
    new Date('2026-12-29T10:00:00.000Z'),
  );
  assert.equal(executed.length, 1);
  assert.equal(executed[0].params[0], '2026-12-29');
  assert.equal(executed[0].params[2], 'select_amount');
  assert.equal(executed[0].params[3], 'k27a');
});
