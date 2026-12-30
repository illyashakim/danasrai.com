-- 0002_marketing_hub.sql
-- Shared D1 Marketing, Multi-Project Leaderboards, Manual Collections & Ad-Tag Config Schema

ALTER TABLE donations ADD COLUMN campaign_code TEXT;
ALTER TABLE donations ADD COLUMN utm_source TEXT;
ALTER TABLE donations ADD COLUMN utm_medium TEXT;
ALTER TABLE donations ADD COLUMN utm_campaign TEXT;
ALTER TABLE donations ADD COLUMN utm_content TEXT;
ALTER TABLE donations ADD COLUMN utm_term TEXT;
ALTER TABLE donations ADD COLUMN gclid TEXT;
ALTER TABLE donations ADD COLUMN referrer_host TEXT;

CREATE INDEX IF NOT EXISTS idx_donations_campaign_status
  ON donations (campaign_code, status, paid_at DESC);

CREATE TABLE IF NOT EXISTS projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  fund_scope TEXT NOT NULL CHECK (fund_scope IN ('infaq', 'zakat', 'both_separated')),
  target_infaq_sen INTEGER NOT NULL DEFAULT 0,
  target_zakat_sen INTEGER NOT NULL DEFAULT 0,
  start_date TEXT,
  end_date TEXT,
  leaderboard_enabled INTEGER NOT NULL DEFAULT 1,
  share_token_hash TEXT UNIQUE,
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  created_by TEXT
);

CREATE TABLE IF NOT EXISTS campaigns (
  code TEXT PRIMARY KEY,
  project_id INTEGER NOT NULL REFERENCES projects(id),
  name TEXT NOT NULL,
  site_target TEXT NOT NULL DEFAULT 'both' CHECK (site_target IN ('danasrai', 'muzakki', 'both')),
  utm_source TEXT NOT NULL,
  utm_medium TEXT NOT NULL,
  utm_campaign TEXT NOT NULL,
  utm_content TEXT,
  target_infaq_sen INTEGER NOT NULL DEFAULT 0,
  target_zakat_sen INTEGER NOT NULL DEFAULT 0,
  show_on_leaderboard INTEGER NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  created_by TEXT
);

CREATE INDEX IF NOT EXISTS idx_campaigns_project
  ON campaigns (project_id, is_active);

CREATE TABLE IF NOT EXISTS manual_collections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  site_key TEXT NOT NULL CHECK (site_key IN ('danasrai', 'muzakki')),
  amount_sen INTEGER NOT NULL CHECK (amount_sen > 0 AND amount_sen <= 500000000),
  channel TEXT NOT NULL CHECK (
    channel IN (
      'bank_islam',
      'duitnow_qr',
      'cash',
      'cheque',
      'lznk_jomzakat',
      'lznk_amil',
      'lznk_statement'
    )
  ),
  reference_no TEXT NOT NULL,
  is_auto_ref INTEGER NOT NULL DEFAULT 0,
  campaign_code TEXT,
  project_id INTEGER REFERENCES projects(id),
  display_name TEXT NOT NULL DEFAULT 'Hamba Allah',
  show_in_feed INTEGER NOT NULL DEFAULT 1,
  received_at TEXT NOT NULL,
  notes TEXT,
  batch_id TEXT,
  recorded_by TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (site_key, reference_no)
);

CREATE INDEX IF NOT EXISTS idx_manual_site_received
  ON manual_collections (site_key, received_at DESC);

CREATE INDEX IF NOT EXISTS idx_manual_campaign
  ON manual_collections (campaign_code);

CREATE INDEX IF NOT EXISTS idx_manual_project
  ON manual_collections (project_id, site_key);

CREATE INDEX IF NOT EXISTS idx_manual_batch
  ON manual_collections (batch_id);

CREATE TABLE IF NOT EXISTS funnel_daily_stats (
  stat_date TEXT NOT NULL,
  site_key TEXT NOT NULL CHECK (site_key IN ('danasrai', 'muzakki')),
  event_name TEXT NOT NULL,
  campaign_code TEXT NOT NULL DEFAULT '_direct',
  utm_source TEXT NOT NULL DEFAULT '_direct',
  meta_key TEXT NOT NULL DEFAULT '_all',
  event_count INTEGER NOT NULL DEFAULT 0,
  value_sum_sen INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (stat_date, site_key, event_name, campaign_code, utm_source, meta_key)
);

CREATE TABLE IF NOT EXISTS site_configs (
  site_key TEXT NOT NULL CHECK (site_key IN ('danasrai', 'muzakki')),
  config_key TEXT NOT NULL,
  config_value TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  updated_by TEXT,
  PRIMARY KEY (site_key, config_key)
);

CREATE TABLE IF NOT EXISTS tracking_configs (
  site_key TEXT PRIMARY KEY CHECK (site_key IN ('danasrai', 'muzakki')),
  google_ads_id TEXT,
  google_ads_conv_primary TEXT,
  google_ads_conv_secondary TEXT,
  ga4_measurement_id TEXT,
  meta_pixel_id TEXT,
  tiktok_pixel_id TEXT,
  google_ads_enabled INTEGER NOT NULL DEFAULT 0,
  ga4_enabled INTEGER NOT NULL DEFAULT 0,
  meta_enabled INTEGER NOT NULL DEFAULT 0,
  tiktok_enabled INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  updated_by TEXT
);

CREATE TABLE IF NOT EXISTS hub_users (
  email TEXT PRIMARY KEY,
  role TEXT NOT NULL CHECK (role IN ('admin', 'marketing')),
  display_name TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

-- Seed 3 default Projects
INSERT OR IGNORE INTO projects (slug, name, fund_scope, sort_order, created_at, created_by)
VALUES
  ('infaq-pembinaan', 'Kempen Infaq & Wakaf Pembinaan', 'infaq', 1, '2026-12-29T00:00:00.000Z', 'system'),
  ('zakat-lznk', 'Kempen Zakat Wakil Amil LZNK', 'zakat', 2, '2026-12-29T00:00:00.000Z', 'system'),
  ('mycircle-ramadan', 'Projek MyCircle Ramadan', 'both_separated', 3, '2026-12-29T00:00:00.000Z', 'system');

-- Seed initial danasrai site_configs
INSERT OR IGNORE INTO site_configs (site_key, config_key, config_value, updated_at, updated_by)
VALUES
  ('danasrai', 'base_collected_rm', '4016613.76', '2026-12-29T00:00:00.000Z', 'system'),
  ('danasrai', 'base_cutoff_iso', '2026-12-22T00:00:00+08:00', '2026-12-29T00:00:00.000Z', 'system'),
  ('danasrai', 'target_rm', '7250000', '2026-12-29T00:00:00.000Z', 'system'),
  ('danasrai', 'physical_progress_pct', '85', '2026-12-29T00:00:00.000Z', 'system'),
  ('danasrai', 'lot_price_rm', '200', '2026-12-29T00:00:00.000Z', 'system'),
  ('danasrai', 'fpx_tip_rm', '1.50', '2026-12-29T00:00:00.000Z', 'system'),
  ('danasrai', 'urgency_text', '85% sudah siap — sokongan anda bantu pembinaan terus berjalan lancar', '2026-12-29T00:00:00.000Z', 'system'),
  ('danasrai', 'banner_active', 'false', '2026-12-29T00:00:00.000Z', 'system'),
  ('danasrai', 'banner_text', '', '2026-12-29T00:00:00.000Z', 'system'),
  ('danasrai', 'last_updated_label', 'Disember 2026', '2026-12-29T00:00:00.000Z', 'system');

-- Seed initial muzakki site_configs (19 existing keys + wakalah_rate_pct)
INSERT OR IGNORE INTO site_configs (site_key, config_key, config_value, updated_at, updated_by)
VALUES
  ('muzakki', 'nisab_emas_rm', '32871.27', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'harga_emas_gram', '386.72', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'harga_perak_gram', '4.50', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'uruf_emas_gram', '200', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'nisab_padi_kg', '1306', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'had_kifayah_diri', '10000', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'had_kifayah_isteri', '4000', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'had_kifayah_anak', '2000', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'fitrah_tempatan', '9.00', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'fitrah_import', '15.00', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'fitrah_basmathi', '23.00', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'fidyah_asas_rm', '2.00', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'fidyah_tinggi_rm', '4.00', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'banner_aktif', 'true', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'banner_teks', 'Tunaikan Zakat Anda Melalui Wakil Amil Sah LZNK (SRAI Kulim) — Layak Rebat Cukai LHDN 100%!', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'tarikh_kemaskini', 'Disember 2026', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'cta_bayar_url', 'https://jom.zakatkedah.com.my?QRH=RVNBMDAwMDkyfDExMDA=', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'cta_whatsapp_url', 'https://sraikulim.wasap.my', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'whatsapp_phone', '60166665073', '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'wakalah_rate_pct', '50', '2026-12-29T00:00:00.000Z', 'system');

-- Seed initial tracking_configs
INSERT OR IGNORE INTO tracking_configs (
  site_key, google_ads_id, google_ads_enabled, ga4_enabled, meta_enabled, tiktok_enabled, updated_at, updated_by
)
VALUES
  ('danasrai', 'AW-17929551951', 1, 0, 0, 0, '2026-12-29T00:00:00.000Z', 'system'),
  ('muzakki', 'AW-17929551951', 0, 0, 0, 0, '2026-12-29T00:00:00.000Z', 'system');
