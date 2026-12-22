import type { D1Database, Fetcher } from '@cloudflare/workers-types';

export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  BILLPLZ_ENV?: string;
  GOOGLE_ADS_ID?: string;
  GOOGLE_ADS_CONVERSION_LABEL?: string;
  BILLPLZ_API_KEY?: string;
  BILLPLZ_COLLECTION_ID?: string;
  BILLPLZ_X_SIGNATURE_KEY?: string;
  GOOGLE_SHEET_CSV_URL?: string;
  GAS_LOG_WEBHOOK_URL?: string;
  GAS_LOG_SECRET?: string;
}
