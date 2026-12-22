CREATE TABLE IF NOT EXISTS donations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  billplz_bill_id TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed')),
  donation_sen INTEGER NOT NULL,
  fee_tip_sen INTEGER NOT NULL DEFAULT 0,
  total_sen INTEGER NOT NULL,
  donor_name TEXT NOT NULL,
  display_name TEXT NOT NULL,
  is_anonymous INTEGER NOT NULL DEFAULT 0,
  donor_email TEXT,
  donor_phone TEXT,
  niat_type TEXT NOT NULL DEFAULT 'self' CHECK (niat_type IN ('self', 'arwah_parent')),
  niat_name TEXT,
  billplz_url TEXT,
  created_at TEXT NOT NULL,
  paid_at TEXT,
  gas_logged_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_donations_status_paid_at
  ON donations (status, paid_at DESC);
