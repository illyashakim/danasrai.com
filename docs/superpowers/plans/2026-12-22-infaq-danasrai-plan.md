# Portal Kutipan Dana SRAI Kulim (`infaq.danasrai.com`) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build and verify the RM0/month LaunchGood-style fundraising portal for Sekolah Rendah Islam Al-Islah (SRAI) Kulim at `https://infaq.danasrai.com` in a new standalone repo `danasrai`, replacing WordPress + Elementor + WooCommerce with Astro static pages, Cloudflare Workers API, Cloudflare D1, Billplz API v3, Google Sheets base tally, and optional Google Apps Script auto-logging.

**Architecture:** Astro 7 (`output: 'static'`) + Tailwind CSS v3 CLI compiles 4 static pages (`/`, `/projek`, `/terima-kasih`, `/pembayaran-gagal`) plus `/404` served via Cloudflare Workers Static Assets with zero Worker-quota cost per pageview. A single Cloudflare Worker (`src/worker.ts`, `run_worker_first: ["/api/*"]`) handles 4 JSON/webhook endpoints (`/api/stats`, `/api/donate`, `/api/billplz/callback`, `/api/receipt`), combining Google Sheet base totals (edge-cached 30 min) with idempotent Cloudflare D1 verified Billplz donations and firing an optional background Apps Script logger via `ctx.waitUntil`.

**Tech Stack:** Node.js v22+ (`node --experimental-strip-types --test`), Astro 7 (`output: 'static'`), Tailwind CSS v3 CLI, TypeScript 5.8, Cloudflare Workers + Static Assets + Cloudflare D1 (`wrangler` v4), Billplz API v3 (Web Crypto HMAC-SHA256 `x_signature`), Google Sheets CSV, Google Apps Script.

**Spec:** `C:\Users\illyashakim\.gemini\antigravity\brain\4982e809-61c5-4c88-a257-01ab4ba6c777\2026-12-22-infaq-danasrai-design.md` (copied into `danasrai/docs/superpowers/specs/2026-12-22-infaq-danasrai-design.md` in Task 1).

## Global Constraints

- New standalone folder & git repo: `c:\Users\illyashakim\OneDrive - Straits Orthopaedics (MFG) Sdn Bhd\Documents\1_Personal\#Project\danasrai` — **never modify** sibling repo `muzakki` (read-only reference only, e.g., copying `logo-danasrai.png`).
- Cost ceiling: **RM0/month** on Cloudflare Workers Free (100k API req/day; unlimited Static Assets) + Cloudflare D1 Free (5M reads/day, 100k writes/day, 5 GB).
- Domain (Phase 1): `https://infaq.danasrai.com` (`wrangler.jsonc` custom domain). Do not modify existing `danasrai.com` WordPress hosting or DNS.
- Institutional facts verbatim: Sekolah Rendah Islam Al-Islah (SRAI) Kulim, JHEAIK `04/2017`, Rangkaian Musleh, sasaran `RM7,250,000`, rujukan asas `RM4,016,613.76`, binaan fizikal `85%`, kadar lot wakaf `RM200`, Bank Islam `02057010044120` (*Akaun Pembangunan SRAI Kulim*), Zakat Wakil Amil `ESA000092` → `https://muzakki.my` (never mix Zakat into Billplz), Google Ads Tag `AW-17929551951`.
- Brand colors matched to `logo-danasrai.png`: SRAI Indigo/Navy `#1E2A78` / `#17205E`, SRAI Teal/Turquoise `#0D9488` / `#14B8A6` / `#2ABFC2`, Warm Alabaster `#FBFBF9`, Gold Accent `#D97706`.
- Strict CSP in `public/_headers`: no `'unsafe-inline'` and no `'unsafe-eval'` for scripts or styles; external scripts restricted to `'self'`, `https://www.googletagmanager.com`, `https://www.googleadservices.com`, `https://googleads.g.doubleclick.net`, and `https://static.cloudflareinsights.com`.
- Privacy & security: never expose `donor_name`, `donor_email`, `donor_phone`, `niat_name`, or `billplz_bill_id` on `GET /api/stats`; always verify Billplz HMAC-SHA256 `x_signature` on both `POST /api/billplz/callback` and `GET /api/receipt`; render all dynamic text in browser via `textContent` (never `innerHTML`).
- Shell environment: Windows PowerShell 5.1 (use `;` instead of `&&` when chaining PowerShell commands, or invoke `npm` scripts cleanly).

## Review Focus

1. **Billplz callback `x_signature` canonicalization with arbitrary/unordered keys:** Billplz v3 POST bodies include variable keys (some empty strings like `due_at=""`); failing to exclude `x_signature`, sort keys case-insensitively/alphabetically, join `key+value` with `|`, and compare in constant time causes valid webhooks to 403 or tampered webhooks to pass. *(Pinned in Task 3)*
2. **Callback vs redirect race condition & idempotent GAS logging:** Donor reaches `/terima-kasih` before `POST /api/billplz/callback` arrives, or Billplz retries the callback multiple times; both paths must transition `pending -> paid` atomically (`WHERE status != 'paid'`) so D1 total counts once and GAS Auto-Log fires at most once. *(Pinned in Task 4)*
3. **Malaysian phone normalization & email-or-phone XOR rule:** Inputs like `+60 12-345 6789`, `012-3456789`, `60123456789`, or email-only / phone-only submissions must normalize cleanly to Billplz-valid `60...` format or pass with email alone, while rejecting missing-both and invalid numbers. *(Pinned in Task 2)*
4. **Mixed timezone comparison (`+08:00` vs Billplz `YYYY-MM-DD HH:mm:ss +0800` vs UTC `Z`) in D1 cutoff math:** Comparing unnormalized timestamp strings in SQLite breaks cutoff filtering around midnight MYT; both `base_cutoff_iso` and stored `paid_at` must normalize to UTC ISO-8601 (`YYYY-MM-DDTHH:mm:ss.sssZ`). *(Pinned in Tasks 1 & 3)*
5. **Donor privacy & XSS in `donor_name` / `niat_name`:** Single-word names, multi-word names, HTML payloads (`<script>`, `<img onerror=...>`), and anonymous opt-outs must strip control chars, shorten public names (`Ahmad F.` or `Hamba Allah`), keep `niat_name` strictly off `/api/stats`, and never inject HTML into the DOM. *(Pinned in Tasks 2 & 4)*

---

## File Structure Map

- `package.json`, `astro.config.mjs`, `tailwind.config.mjs`, `tsconfig.json`, `tsconfig.worker.json`, `wrangler.jsonc`, `.gitignore`, `src/env.d.ts`: Project build, TypeScript, Tailwind CLI, and Cloudflare Workers + D1 configuration.
- `migrations/0001_init.sql`: D1 `donations` table + index on `(status, paid_at DESC)`.
- `google-sheet-template.csv`: Ready-to-import Google Sheet key/value template.
- `apps-script/donation-logger.gs`: Ready-to-paste Google Apps Script Web App for optional treasurer auto-logging.
- `src/lib/config.ts`: Campaign config defaults, RFC-4180 CSV parser, anti-SSRF Google Sheet validators, UTC timestamp normalizer (`toUtcIso`).
- `src/lib/validation.ts`: Donation form validator, MY phone normalizer, privacy-safe `display_name` formatter, plain-text sanitizer.
- `src/lib/billplz.ts`: Billplz v3 API client (`createBillplzBill`, `fetchBillplzBill`), callback & redirect HMAC-SHA256 `x_signature` verifiers, Billplz timestamp parser.
- `src/lib/donations-repo.ts`: D1 queries (`createPendingDonation`, `markDonationPaidIdempotent`, `markDonationFailed`, `getLiveDonationStats`, `getDonationByBillId`) + fail-safe background GAS logger (`logDonationToGas`).
- `src/worker.ts`: Cloudflare Worker router handling `/api/stats`, `/api/donate`, `/api/billplz/callback`, `/api/receipt`, and `ASSETS.fetch`.
- `src/data/campaign.ts`: Verified SRAI institutional copy, 6 Giving Levels, construction timeline, gallery manifest, 4 PICs, 3 hadis, FAQ items, allowed outbound URLs.
- `src/styles/global.css`: Tailwind directives, SRAI Indigo/Teal theme tokens, subtle Islamic geometric pattern, tabular-nums, print receipt styles.
- `src/layouts/Layout.astro`: Shared HTML layout, SEO/OG/JSON-LD, first-party Google Ads init (`gtag-init.ts`).
- `src/components/`: `Header.astro`, `HeroCampaign.astro`, `CampaignTabs.astro`, `DonationWidget.astro`, `FooterAndStickyBar.astro`.
- `src/pages/`: `index.astro`, `projek.astro`, `terima-kasih.astro`, `pembayaran-gagal.astro`, `404.astro`.
- `src/scripts/`: `gtag-init.ts`, `campaign-app.ts`, `receipt-app.ts`.
- `public/`: `_headers`, `robots.txt`, `sitemap.xml`, `favicon.*`, `og-image.jpg`, `images/*`.
- `tests/`: `config.test.ts`, `validation.test.ts`, `billplz.test.ts`, `worker-api.test.ts`, `ui-build.test.ts`.
- `README.md`, `SECURITY.md`: Local dev, D1 migration, Secrets, Billplz Sandbox → Live checklist, GAS setup, and Phase 3 `danasrai.com` cutover guide.

---

### Task 1: Project Scaffolding, Visual Assets, D1 Migration & Config/Anti-SSRF Module

**Files:**
- Create: `danasrai/package.json`
- Create: `danasrai/astro.config.mjs`
- Create: `danasrai/tailwind.config.mjs`
- Create: `danasrai/tsconfig.json`
- Create: `danasrai/tsconfig.worker.json`
- Create: `danasrai/wrangler.jsonc`
- Create: `danasrai/.gitignore`
- Create: `danasrai/src/env.d.ts`
- Create: `danasrai/migrations/0001_init.sql`
- Create: `danasrai/google-sheet-template.csv`
- Create: `danasrai/docs/superpowers/specs/2026-12-22-infaq-danasrai-design.md` (copy of approved spec)
- Create: `danasrai/docs/superpowers/plans/2026-12-22-infaq-danasrai-plan.md` (copy of this plan)
- Create: `danasrai/public/images/*` (downloaded & verified official logos, site photos, 4 PIC portraits, DuitNow QR)
- Create: `danasrai/src/lib/config.ts`
- Test: `danasrai/tests/config.test.ts`

**Interfaces:**
- Consumes: None (foundation task).
- Produces:
  - `export interface CampaignConfig { base_collected_rm: number; base_cutoff_utc: string; target_rm: number; physical_progress_pct: number; lot_price_rm: number; fpx_tip_rm: number; urgency_text: string; banner_active: boolean; banner_text: string; last_updated_label: string; }`
  - `export const DEFAULT_CAMPAIGN_CONFIG: CampaignConfig`
  - `export function toUtcIso(raw: string): string | null`
  - `export function isAllowedGoogleSheetUrl(raw: string): boolean`
  - `export function isAllowedGoogleRedirectUrl(raw: string): boolean`
  - `export function parseCsvRows(csvText: string): string[][]`
  - `export function parseAndSanitizeConfigCsv(csvText: string): CampaignConfig`
  - `export interface Env` in `src/env.d.ts` (`ASSETS: Fetcher; DB: D1Database; BILLPLZ_ENV?: string; GOOGLE_ADS_ID?: string; GOOGLE_ADS_CONVERSION_LABEL?: string; BILLPLZ_API_KEY?: string; BILLPLZ_COLLECTION_ID?: string; BILLPLZ_X_SIGNATURE_KEY?: string; GOOGLE_SHEET_CSV_URL?: string; GAS_LOG_WEBHOOK_URL?: string; GAS_LOG_SECRET?: string;`)

- [ ] **Step 1: Initialize standalone `danasrai` repo, configs, D1 migration, and template CSV**

Create directory `c:\Users\illyashakim\OneDrive - Straits Orthopaedics (MFG) Sdn Bhd\Documents\1_Personal\#Project\danasrai`, run `git init`, copy the approved spec and this plan into `docs/superpowers/specs/` and `docs/superpowers/plans/`, and create:
- `package.json`: mirrors `muzakki` (`astro` `^7.3.8`, `@astrojs/check`, `tailwindcss` `^3.4.17`, `typescript` `^5.8.0`, `wrangler` `^4.172.1`) with scripts `build:css`, `dev`, `build`, `preview`, `check`, `test` (`node --experimental-strip-types --test tests/*.test.ts`), `db:migrate:local` (`wrangler d1 migrations apply danasrai-db --local`), `db:migrate:remote` (`wrangler d1 migrations apply danasrai-db --remote`), `deploy`.
- `astro.config.mjs`: `site: 'https://infaq.danasrai.com'`, `output: 'static'`, `compressHTML: true`.
- `tailwind.config.mjs`: `Inter` + `Plus Jakarta Sans` + SRAI brand color extensions (`srai-navy`, `srai-teal`, `srai-gold`, `srai-surface`).
- `tsconfig.json`, `tsconfig.worker.json`, `.gitignore`, `src/env.d.ts`.
- `wrangler.jsonc`: `name: "danasrai-infaq"`, `main: "src/worker.ts"`, `assets: { directory: "./dist", binding: "ASSETS", not_found_handling: "404-page", run_worker_first: ["/api/*"] }`, `routes: [{ pattern: "infaq.danasrai.com", custom_domain: true }]`, `d1_databases: [{ binding: "DB", database_name: "danasrai-db", database_id: "REPLACE_WITH_D1_DATABASE_ID", migrations_dir: "migrations" }]`, `vars: { BILLPLZ_ENV: "sandbox", GOOGLE_ADS_ID: "AW-17929551951" }`, `observability: { enabled: true }`.
- `migrations/0001_init.sql`: exact `donations` table and `idx_donations_status_paid_at` index from Spec Section 5.3.
- `google-sheet-template.csv`: all 10 keys from Spec Section 5.3 with defaults (`base_collected_rm=4016613.76`, `base_cutoff_iso=2026-12-22T00:00:00+08:00`, `target_rm=7250000`, `physical_progress_pct=85`, `lot_price_rm=200`, `fpx_tip_rm=1.50`, etc.).

Run `npm install` in `danasrai`.
Expected: `node_modules` installed cleanly with exit code 0.

- [ ] **Step 2: Download official visual assets from `danasrai.com` and copy `logo-danasrai.png`**

Copy `muzakki/public/images/logo-danasrai.png` to `danasrai/public/images/logo-srai.png` (and generate `favicon.png` / `apple-touch-icon.png`). Download official assets from `danasrai.com/wp-content/uploads/` into `danasrai/public/images/`:
- Logos: `Dana-Srai-Logo-White.png`, `Logo-SRAI-Wide.png`
- Hero & progress photos: `1.jpg`, selected Feb 2026 & Jul 2026 site photos (`site-2026-02-*.jpg`, `site-2026-07-*.jpg`)
- 4 PIC portraits: `pic-hafiz.jpg`, `pic-azrin.jpg`, `pic-saif.jpg`, `pic-illyas.jpg`
- Official DuitNow QR: `qr-bank-islam-srai.jpg`

Verify every downloaded file exists and is non-empty (> 1 KB).

- [ ] **Step 3: Write failing tests in `danasrai/tests/config.test.ts`**

```ts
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

  it('normalizes MYT +08:00 and UTC cutoff timestamps into UTC ISO-8601 (Review Focus #4)', () => {
    assert.equal(toUtcIso('2026-12-22T00:00:00+08:00'), '2026-12-21T16:00:00.000Z');
    assert.equal(toUtcIso('2026-12-22T08:30:00Z'), '2026-12-22T08:30:00.000Z');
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
```

- [ ] **Step 4: Run test to verify it fails**

Run (in `danasrai`): `npm test`
Expected: FAIL (`Cannot find module '../src/lib/config.ts'`).

- [ ] **Step 5: Implement `src/lib/config.ts`**

Implement `CampaignConfig`, `DEFAULT_CAMPAIGN_CONFIG` (with `base_collected_rm: 4016613.76`, `base_cutoff_utc: '2026-12-21T16:00:00.000Z'`, `target_rm: 7250000`, `physical_progress_pct: 85`, `lot_price_rm: 200`, `fpx_tip_rm: 1.5`), `toUtcIso`, `isAllowedGoogleSheetUrl`, `isAllowedGoogleRedirectUrl`, RFC-4180 `parseCsvRows`, and `parseAndSanitizeConfigCsv` with strict numeric bounds (`base_collected_rm` `[0, 100_000_000]`, `target_rm` `[1000, 100_000_000]`, `physical_progress_pct` `[0, 100]`, `lot_price_rm` `[10, 10_000]`, `fpx_tip_rm` `[0, 10]`) and ASCII control-char sanitization.

- [ ] **Step 6: Run tests and typecheck to verify pass**

Run (in `danasrai`): `npm test`
Expected: PASS (all 4 tests in `config.test.ts` pass).

- [ ] **Step 7: Commit**

```powershell
git add .
git commit -m "chore: scaffold danasrai project, assets, D1 schema, and config module"
```

---

### Task 2: Donation Validation, Malaysian Phone Normalizer & Privacy Formatter

**Files:**
- Create: `danasrai/src/lib/validation.ts`
- Test: `danasrai/tests/validation.test.ts`

**Interfaces:**
- Consumes: `DEFAULT_CAMPAIGN_CONFIG` from `src/lib/config.ts`.
- Produces:
  - `export type NiatType = 'self' | 'arwah_parent';`
  - `export interface ValidatedDonationInput { donation_sen: number; fee_tip_sen: number; total_sen: number; donor_name: string; display_name: string; is_anonymous: boolean; donor_email: string | null; donor_phone: string | null; niat_type: NiatType; niat_name: string | null; }`
  - `export type ValidationResult = { ok: true; data: ValidatedDonationInput } | { ok: false; error: string };`
  - `export function sanitizePlainText(raw: unknown, maxLength: number): string`
  - `export function normalizeMalaysiaPhone(raw: unknown): string | null`
  - `export function formatPublicDisplayName(donorName: string, isAnonymous: boolean): string`
  - `export function validateDonationInput(payload: unknown, fpxTipRm?: number): ValidationResult`

- [ ] **Step 1: Write failing tests in `danasrai/tests/validation.test.ts`**

```ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatPublicDisplayName,
  normalizeMalaysiaPhone,
  sanitizePlainText,
  validateDonationInput,
} from '../src/lib/validation.ts';

describe('donation validation & privacy (Review Focus #3 & #5)', () => {
  it('normalizes Malaysian phone formats into Billplz 60... format', () => {
    assert.equal(normalizeMalaysiaPhone('012-345 6789'), '60123456789');
    assert.equal(normalizeMalaysiaPhone('+60 11-1234 5678'), '601112345678');
    assert.equal(normalizeMalaysiaPhone('60195041921'), '60195041921');
    assert.equal(normalizeMalaysiaPhone('12345'), null);
    assert.equal(normalizeMalaysiaPhone(''), null);
  });

  it('formats privacy-safe public display names and respects anonymous flag', () => {
    assert.equal(formatPublicDisplayName('Muhammad Illyas Hakim', false), 'Muhammad I.');
    assert.equal(formatPublicDisplayName('Ali', false), 'Ali');
    assert.equal(formatPublicDisplayName('Siti Aisyah', true), 'Hamba Allah');
    assert.equal(formatPublicDisplayName('<script>alert(1)</script> Ahmad', false), 'Ahmad');
  });

  it('accepts valid donation with email-only, phone-only, FPX tip, and arwah dedication', () => {
    const res = validateDonationInput({
      donation_rm: 200,
      cover_fpx_fee: true,
      donor_name: 'Ahmad Faisal',
      donor_email: 'ahmad@example.com',
      donor_phone: '',
      is_anonymous: false,
      niat_type: 'arwah_parent',
      niat_name: 'Allahyarham Hj. Ismail bin Ali',
    });
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.data.donation_sen, 20000);
      assert.equal(res.data.fee_tip_sen, 150);
      assert.equal(res.data.total_sen, 20150);
      assert.equal(res.data.display_name, 'Ahmad F.');
      assert.equal(res.data.donor_phone, null);
      assert.equal(res.data.niat_name, 'Allahyarham Hj. Ismail bin Ali');
    }

    const phoneOnly = validateDonationInput({
      donation_rm: 30,
      cover_fpx_fee: false,
      donor_name: 'Nurul Huda',
      donor_email: '',
      donor_phone: '016-666 5073',
      is_anonymous: true,
      niat_type: 'self',
      niat_name: 'Ignored when self',
    });
    assert.equal(phoneOnly.ok, true);
    if (phoneOnly.ok) {
      assert.equal(phoneOnly.data.total_sen, 3000);
      assert.equal(phoneOnly.data.donor_email, null);
      assert.equal(phoneOnly.data.donor_phone, '60166665073');
      assert.equal(phoneOnly.data.display_name, 'Hamba Allah');
      assert.equal(phoneOnly.data.niat_name, null);
    }
  });

  it('rejects below RM10, above RM30,000, missing both contact fields, and strips HTML/control chars', () => {
    assert.equal(validateDonationInput({ donation_rm: 9.99, donor_name: 'Ali', donor_email: 'a@b.co' }).ok, false);
    assert.equal(validateDonationInput({ donation_rm: 30001, donor_name: 'Ali', donor_email: 'a@b.co' }).ok, false);
    assert.equal(validateDonationInput({ donation_rm: 50, donor_name: 'Ali', donor_email: '', donor_phone: '' }).ok, false);
    assert.equal(validateDonationInput({ donation_rm: 50, donor_name: 'Ali', donor_email: 'bad-email', donor_phone: '' }).ok, false);
    assert.equal(sanitizePlainText('<b>Test</b>\u0000\nLine', 120), 'Test Line');
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run (in `danasrai`): `npm test`
Expected: FAIL (`Cannot find module '../src/lib/validation.ts'`).

- [ ] **Step 3: Implement `src/lib/validation.ts`**

Implement `sanitizePlainText` (strip HTML tags `<[^>]*>`, strip control chars `[\u0000-\u001F\u007F]`, collapse whitespace, slice `maxLength`), `normalizeMalaysiaPhone` (strip non-digits, convert leading `0` to `60`, validate `^60[1-9][0-9]{7,10}$`), `formatPublicDisplayName` (return `'Hamba Allah'` if anonymous or empty; otherwise first token + optional second-token initial `X.`), and `validateDonationInput` enforcing RM10–RM30,000 bounds, `Math.round(amount * 100)` sen precision, opt-in FPX tip, name 2–100 chars, email-or-phone XOR requirement, and `niat_name` max 120 chars (null when `niat_type === 'self'`).

- [ ] **Step 4: Run tests to verify pass**

Run (in `danasrai`): `npm test`
Expected: PASS (all tests in `config.test.ts` and `validation.test.ts` pass).

- [ ] **Step 5: Commit**

```powershell
git add src/lib/validation.ts tests/validation.test.ts
git commit -m "feat: add donation validation, MY phone normalization, and privacy formatter"
```

---

### Task 3: Billplz API v3 Client & HMAC-SHA256 X-Signature Verifier

**Files:**
- Create: `danasrai/src/lib/billplz.ts`
- Test: `danasrai/tests/billplz.test.ts`

**Interfaces:**
- Consumes: None (pure Web Crypto + Fetch).
- Produces:
  - `export type BillplzEnvMode = 'sandbox' | 'production';`
  - `export interface CreateBillParams { collectionId: string; apiKey: string; envMode: BillplzEnvMode; amountSen: number; name: string; email: string | null; mobile: string | null; description: string; callbackUrl: string; redirectUrl: string; reference1Label?: string; reference1?: string; }`
  - `export interface BillplzBillResponse { id: string; collection_id: string; paid: boolean; state: string; amount: number; paid_amount: number; url: string; paid_at: string | null; }`
  - `export function getBillplzBaseUrl(envMode: string | undefined): string`
  - `export function parseBillplzTimestampToUtcIso(raw: string | null | undefined): string | null`
  - `export function buildCallbackSignatureSource(params: Record<string, string>): string`
  - `export function buildRedirectSignatureSource(params: { id: string; paid_at: string; paid: string }): string`
  - `export async function computeHmacSha256Hex(message: string, secret: string): Promise<string>`
  - `export async function verifyCallbackSignature(params: Record<string, string>, xSignatureKey: string): Promise<boolean>`
  - `export async function verifyRedirectSignature(params: { id: string; paid_at: string; paid: string; x_signature: string }, xSignatureKey: string): Promise<boolean>`
  - `export async function createBillplzBill(params: CreateBillParams, fetchImpl?: typeof fetch): Promise<BillplzBillResponse>`
  - `export async function fetchBillplzBill(billId: string, apiKey: string, envMode: BillplzEnvMode, fetchImpl?: typeof fetch): Promise<BillplzBillResponse>`

- [ ] **Step 1: Write failing tests in `danasrai/tests/billplz.test.ts`**

```ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCallbackSignatureSource,
  buildRedirectSignatureSource,
  computeHmacSha256Hex,
  createBillplzBill,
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
      await verifyRedirectSignature({ id: 'abc123', paid_at: '2026-12-22 15:30:00 +0800', paid: 'true', x_signature: sig }, secret),
      true,
    );
    assert.equal(
      await verifyRedirectSignature({ id: 'abc124', paid_at: '2026-12-22 15:30:00 +0800', paid: 'true', x_signature: sig }, secret),
      false,
    );
  });

  it('parses Billplz timestamp format YYYY-MM-DD HH:mm:ss +0800 into UTC ISO-8601', () => {
    assert.equal(parseBillplzTimestampToUtcIso('2026-12-22 00:05:00 +0800'), '2026-12-21T16:05:00.000Z');
    assert.equal(parseBillplzTimestampToUtcIso('2026-12-22T08:00:00+08:00'), '2026-12-22T00:00:00.000Z');
    assert.equal(parseBillplzTimestampToUtcIso(''), null);
  });

  it('sends Basic Auth form payload to Billplz /bills endpoint and parses response', async () => {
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
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run (in `danasrai`): `npm test`
Expected: FAIL (`Cannot find module '../src/lib/billplz.ts'`).

- [ ] **Step 3: Implement `src/lib/billplz.ts`**

Implement Web Crypto HMAC-SHA256 (`crypto.subtle.importKey` + `sign`), constant-time hex comparison (XOR accumulator over equal-length strings), Billplz callback canonical source builder (exclude `x_signature`, sort keys ascending with locale-independent ASCII order, format `${key}${value}` joined by `|`), redirect canonical source builder (`billplzid${id}|billplzpaid_at${paid_at}|billplzpaid${paid}`), Billplz timestamp parser (convert `YYYY-MM-DD HH:mm:ss +0800` → `YYYY-MM-DDTHH:mm:ss+08:00` → `Date.toISOString()`), and `createBillplzBill` / `fetchBillplzBill` using `AbortSignal.timeout(10000)`.

- [ ] **Step 4: Run tests to verify pass**

Run (in `danasrai`): `npm test`
Expected: PASS (all tests in `config.test.ts`, `validation.test.ts`, and `billplz.test.ts` pass).

- [ ] **Step 5: Commit**

```powershell
git add src/lib/billplz.ts tests/billplz.test.ts
git commit -m "feat: add Billplz API v3 client and HMAC-SHA256 X-Signature verifier"
```

---

### Task 4: D1 Repository, Optional GAS Auto-Logger & Cloudflare Worker API

**Files:**
- Create: `danasrai/src/lib/donations-repo.ts`
- Create: `danasrai/src/worker.ts`
- Create: `danasrai/apps-script/donation-logger.gs`
- Test: `danasrai/tests/worker-api.test.ts`

**Interfaces:**
- Consumes:
  - `CampaignConfig`, `DEFAULT_CAMPAIGN_CONFIG`, `isAllowedGoogleSheetUrl`, `isAllowedGoogleRedirectUrl`, `parseAndSanitizeConfigCsv` from `src/lib/config.ts`
  - `validateDonationInput`, `ValidatedDonationInput` from `src/lib/validation.ts`
  - `createBillplzBill`, `fetchBillplzBill`, `getBillplzBaseUrl`, `parseBillplzTimestampToUtcIso`, `verifyCallbackSignature`, `verifyRedirectSignature` from `src/lib/billplz.ts`
- Produces:
  - `export interface DonationRecord { billplz_bill_id: string; status: 'pending' | 'paid' | 'failed'; donation_sen: number; fee_tip_sen: number; total_sen: number; donor_name: string; display_name: string; is_anonymous: number; donor_email: string | null; donor_phone: string | null; niat_type: 'self' | 'arwah_parent'; niat_name: string | null; billplz_url: string | null; created_at: string; paid_at: string | null; gas_logged_at: string | null; }`
  - `export interface PublicSupporter { display_name: string; donation_sen: number; paid_at: string; }`
  - `export interface StatsApiResponse { source: 'sheet' | 'fallback'; collected_rm: number; target_rm: number; progress_pct: number; remaining_rm: number; physical_progress_pct: number; billplz_delta_rm: number; billplz_donor_count: number; lot_price_rm: number; fpx_tip_rm: number; urgency_text: string; banner_active: boolean; banner_text: string; last_updated_label: string; supporters: PublicSupporter[]; }`
  - `export interface ReceiptApiResponse { bill_id: string; status: 'paid' | 'failed' | 'pending'; donation_rm: number; fee_tip_rm: number; total_rm: number; donor_name: string; niat_type: 'self' | 'arwah_parent'; niat_name: string | null; paid_at: string | null; ads_conversion_send_to: string | null; }`
  - `export function createWorkerHandler(deps?: { fetchImpl?: typeof fetch; now?: () => Date }): ExportedHandler<Env>` (and `export default createWorkerHandler()`) in `src/worker.ts`.

- [ ] **Step 1: Write failing tests in `danasrai/tests/worker-api.test.ts`**

Write an in-memory mock `D1Database` implementing `prepare(sql).bind(...args).first() / .all() / .run()` for our 5 queries, plus mock `ExecutionContext` capturing `waitUntil` promises, and assert:
1. `GET /api/stats`: combines `base_collected_rm` + D1 `SUM(donation_sen)` only for `status = 'paid' AND paid_at >= base_cutoff_utc`; returns 20 latest supporters with **strictly** `{ display_name, donation_sen, paid_at }` and zero PII keys (`donor_name`, `donor_email`, `donor_phone`, `niat_name`, `billplz_bill_id` must all be `undefined`).
2. `POST /api/donate`: validates body, creates Billplz bill, inserts `pending` row in D1, returns `{ checkout_url }`; rejects invalid body with `400`.
3. `POST /api/billplz/callback`: rejects invalid/missing `x_signature` with `403`; accepts valid signed callback, marks row `paid` once, triggers GAS logger exactly once via `waitUntil`; second duplicate callback returns `200` without double-counting or re-calling GAS (**Review Focus #2**).
4. `GET /api/receipt` race condition (**Review Focus #2**): when redirect `x_signature` is valid and `paid=true` while D1 row is still `pending`, Worker calls `fetchBillplzBill`, confirms `paid: true`, marks D1 `paid` atomically, fires GAS logger once, and returns full private receipt including `niat_name`; subsequent callback does NOT re-fire GAS. Also rejects tampered `x_signature` with `403` (**Review Focus #5**).
5. GAS failure isolation: if `GAS_LOG_WEBHOOK_URL` returns `500` or throws network error, callback still returns `200 OK` and D1 remains `paid`.

- [ ] **Step 2: Run test to verify it fails**

Run (in `danasrai`): `npm test`
Expected: FAIL (`Cannot find module '../src/worker.ts'`).

- [ ] **Step 3: Implement `src/lib/donations-repo.ts`, `src/worker.ts`, and `apps-script/donation-logger.gs`**

- `src/lib/donations-repo.ts`: parameterized SQL statements against `D1Database` (`createPendingDonation`, `markDonationPaidIdempotent` returning `{ transitioned: boolean }`, `markDonationFailed`, `getLiveDonationStats`, `getDonationByBillId`, `markGasLogged`) and `logDonationToGas(record, env, fetchImpl)` (returns immediately if `GAS_LOG_WEBHOOK_URL` is unset; sends POST JSON with `secret: env.GAS_LOG_SECRET`, `AbortSignal.timeout(5000)`, catches all errors cleanly).
- `src/worker.ts`:
  - `GET /api/stats` (30-min edge cache for Google Sheet CSV with `muzakki.my` anti-SSRF 64KB bounded reader; 60-sec edge cache on `/api/stats` JSON; falls back cleanly to `DEFAULT_CAMPAIGN_CONFIG`).
  - `POST /api/donate` (rejects oversized JSON > 8KB; supports optional honeypot field `website` silently rejected with 400; calls `createBillplzBill` and `createPendingDonation`).
  - `POST /api/billplz/callback` (parses `application/x-www-form-urlencoded`, verifies `x_signature`, idempotently updates D1, schedules `logDonationToGas` via `ctx.waitUntil` only on first `paid` transition, purges `/api/stats` cache key via `caches.default.delete`).
  - `GET /api/receipt` (reads `billplz[id]`, `billplz[paid]`, `billplz[paid_at]`, `billplz[x_signature]` or flat query params; verifies redirect `x_signature`; handles `pending` race condition via `fetchBillplzBill`; computes `ads_conversion_send_to` from `env.GOOGLE_ADS_ID` + `env.GOOGLE_ADS_CONVERSION_LABEL` if set; returns `Cache-Control: no-store` private receipt JSON).
- `apps-script/donation-logger.gs`: clean Google Apps Script `doPost(e)` verifying shared `secret` from Script Properties (`GAS_LOG_SECRET`), checking duplicate `bill_id` with `LockService`, and appending `[paid_at_myt, bill_id, donor_name, display_name, donation_rm, fee_tip_rm, total_rm, niat_type, niat_name, donor_email, donor_phone]` to sheet tab `Rekod Billplz`.

- [ ] **Step 4: Run tests and Worker TypeScript check**

Run (in `danasrai`): `npm test`
Expected: PASS (all unit & Worker API tests pass).

- [ ] **Step 5: Commit**

```powershell
git add src/lib/donations-repo.ts src/worker.ts apps-script/donation-logger.gs tests/worker-api.test.ts
git commit -m "feat: implement D1 repository, Worker API endpoints, and optional GAS logger"
```

---

### Task 5: Brand Design System, Campaign Data & Main LaunchGood Campaign Page (`/`)

**Files:**
- Create: `danasrai/src/styles/global.css`
- Create: `danasrai/src/data/campaign.ts`
- Create: `danasrai/src/scripts/gtag-init.ts`
- Create: `danasrai/src/layouts/Layout.astro`
- Create: `danasrai/src/components/Header.astro`
- Create: `danasrai/src/components/HeroCampaign.astro`
- Create: `danasrai/src/components/CampaignTabs.astro`
- Create: `danasrai/src/components/DonationWidget.astro`
- Create: `danasrai/src/components/FooterAndStickyBar.astro`
- Create: `danasrai/src/scripts/campaign-app.ts`
- Create: `danasrai/src/pages/index.astro`

**Interfaces:**
- Consumes:
  - `DEFAULT_CAMPAIGN_CONFIG` from `src/lib/config.ts`
  - `StatsApiResponse` contract from `GET /api/stats`
  - `POST /api/donate` request/response contract from Task 4
- Produces:
  - `src/data/campaign.ts`: exports `INSTITUTION`, `GIVING_LEVELS` (6 cards: `RM30`, `RM50`, `RM100`, `RM200` featured 1 Lot Wakaf, `RM600` 3 Lot Wakaf, `RM1000` 5 Lot Wakaf), `TIMELINE_UPDATES`, `GALLERY_PHOTOS`, `PICS` (4 official PICs), `HADIS_LIST`, `FAQ_ITEMS`.
  - `Layout.astro` props: `{ title: string; description: string; canonicalPath: string; noindex?: boolean; }`
  - DOM hooks on `/` consumed by `campaign-app.ts`: `#announcement-bar`, `#progress-amount`, `#progress-bar-fill`, `#progress-pct`, `#remaining-amount`, `#physical-pct`, `#supporters-list`, `#donation-form`, `#giving-level-btn`, `#zakat-tab-panel`, `#copy-bank-btn`, `#share-wa-btn`.

- [ ] **Step 1: Create `src/styles/global.css`, `src/data/campaign.ts`, `src/scripts/gtag-init.ts`, and `src/layouts/Layout.astro`**

- `src/styles/global.css`: SRAI Indigo (`#1E2A78` / `#17205E`) + Teal (`#0D9488` / `#14B8A6`) + Alabaster (`#FBFBF9`) + Gold (`#D97706`), subtle Islamic geometric header pattern (`.srai-islamic-pattern`), `.tabular-nums`, keyboard focus ring (`#0D9488`), and `@media print` receipt rules.
- `src/data/campaign.ts`: All verified SRAI Kulim institutional facts, 6 LaunchGood-style Giving Levels anchored on `RM200 = 1 Lot Wakaf`, construction timeline (Sept 2025 – Jul 2026), photo manifest referencing local `/images/*`, 4 PICs, 3 sahih/hasan hadis, FAQ items, and allowlisted outbound URLs (`https://muzakki.my`, `https://jom.zakatkedah.com.my?QRH=RVNBMDAwMDkyfDExMDA=`).
- `src/scripts/gtag-init.ts`: First-party external module loading `AW-17929551951` cleanly without inline `<script>` tags so CSP stays free of `'unsafe-inline'`.
- `src/layouts/Layout.astro`: Links `/styles.css` (compiled Tailwind), Google Fonts (`Plus Jakarta Sans` + `Inter`), Open Graph / Twitter metadata (`og-image.jpg`), Organization JSON-LD, and `gtag-init.ts`.

- [ ] **Step 2: Create LaunchGood-style components and `src/pages/index.astro`**

- `Header.astro`: Dynamic announcement bar (hydrated from `/api/stats`) + crisp sticky nav with `logo-srai.png`, links to `/`, `/projek`, `https://muzakki.my` (Zakat), and primary Teal `Sumbang Sekarang` button.
- `HeroCampaign.astro`: 2-column desktop split hero — Left: JHEAIK `04/2017` verified badge, headline *"Bina Sekolah, Bina Generasi"*, main construction photo gallery with clickable thumbnail strip; Right: sticky progress card showing `RM4,016,613.76` / `RM7.25 juta`, Teal progress bar, urgency pill, 3 stats (`% Terkumpul`, `Baki Diperlukan`, `% Binaan Siap`), primary `Sumbang Sekarang` CTA, and `Kongsi WhatsApp / Salin Pautan` buttons.
- `CampaignTabs.astro`: Clean LaunchGood tab bar (`Kisah`, `Perkembangan`, `Penderma Terkini`, `Soalan Lazim & PIC`) — includes story summary + link to `/projek`, 3 hadis, Bank Islam `02057010044120` 1-click copy card + DuitNow QR modal/preview, timeline & 2026 photo grid, live supporters list container, and FAQ + 4 PIC cards.
- `DonationWidget.astro`: Right-column sticky card (`id="sumbang"`) with 2 clear mode tabs:
  - **Infaq / Wakaf Pembinaan (Billplz FPX):** 6 Giving Level cards (`RM200 — 1 Lot Wakaf` highlighted & pre-selected) + Custom Amount input (min `RM10`), radio selector for Niat (*Diri Sendiri & Keluarga* vs *Wakaf atas nama Ibu / Bapa / Arwah* + conditional `niat_name` input), transparent opt-in checkbox (*"Tambah RM1.50 tanggung caj FPX"* unchecked by default with live breakdown), donor inputs (Name, Email, MY Phone, Hamba Allah checkbox, hidden honeypot), and primary FPX submit button with inline loading/error states.
  - **Zakat (Rebat LHDN 100%):** Clear explanation that Zakat requires official LZNK receipt, with direct CTA to `https://muzakki.my` (Wakil Amil SRAI `ESA000092`) — zero Billplz form inside this tab.
- `FooterAndStickyBar.astro`: Institutional footer (JHEAIK `04/2017`, address, links) + mobile sticky bottom bar (`< 1024px`) showing `%`, `Sumbang Sekarang`, and WhatsApp Share.

- [ ] **Step 3: Implement `src/scripts/campaign-app.ts`**

Client TypeScript module handling:
- Fetching `/api/stats` on load and hydrating progress bar, RM figures, urgency pill, optional announcement bar, and 20 live supporters using `document.createElement` + `textContent` ONLY (zero `innerHTML`, Review Focus #5), with Malay relative timestamps (*"5 minit lalu"*, *"2 jam lalu"*).
- Interactive media thumbnail switching, campaign tab switching, Infaq vs Zakat widget tab switching, Giving Level selection, custom amount sync, live total calculation (`infaq + RM1.50` when FPX checkbox toggled), `niat_type` conditional input, `POST /api/donate` submission with client-side validation + redirect to `checkout_url`, 1-click Bank Islam account copy, and WhatsApp share helper.

- [ ] **Step 4: Build and typecheck `/`**

Run (in `danasrai`): `npm run build` and `npm run check`
Expected: Both exit 0 with `dist/index.html` and `public/styles.css` generated cleanly.

- [ ] **Step 5: Commit**

```powershell
git add src/styles/global.css src/data/campaign.ts src/scripts/gtag-init.ts src/scripts/campaign-app.ts src/layouts/Layout.astro src/components src/pages/index.astro
git commit -m "feat: build LaunchGood-style main campaign page and donation widget"
```

---

### Task 6: Dedicated School Profile (`/projek`), Verified Receipt (`/terima-kasih`), Failed Payment (`/pembayaran-gagal`) & `404`

**Files:**
- Create: `danasrai/src/pages/projek.astro`
- Create: `danasrai/src/pages/terima-kasih.astro`
- Create: `danasrai/src/scripts/receipt-app.ts`
- Create: `danasrai/src/pages/pembayaran-gagal.astro`
- Create: `danasrai/src/pages/404.astro`

**Interfaces:**
- Consumes:
  - `Layout.astro`, `Header.astro`, `FooterAndStickyBar.astro` from Task 5
  - `INSTITUTION`, `TIMELINE_UPDATES`, `GALLERY_PHOTOS`, `PICS` from `src/data/campaign.ts`
  - `GET /api/stats` & `GET /api/receipt` contracts from Task 4
- Produces:
  - Static routes `/projek`, `/terima-kasih`, `/pembayaran-gagal`, `/404`
  - Print-ready receipt UI & once-per-`bill_id` Google Ads conversion trigger in `src/scripts/receipt-app.ts`

- [ ] **Step 1: Create `src/pages/projek.astro`**

Deep-dive profile page tailored for high-value/corporate donors and WhatsApp sharing:
- Hero profile banner with SRAI Indigo Islamic pattern, JHEAIK `04/2017` & Sekolah Rangkaian Musleh credentials.
- Full school journey (2016 in 6 rented shop lots at Pusat Perniagaan Putra, Kelang Lama → UPKK/SPI/SPPIM excellence → need for permanent 4-storey complex).
- Live synced funding snapshot card (hydrated via `/api/stats`) + complete construction timeline + full responsive gallery of 2025–2026 site photos.
- Official verification block: Billplz FPX, Bank Islam `02057010044120` (with copy button), DuitNow QR, and Zakat Kedah LHDN 100% rebate CTA (`https://muzakki.my`).
- 4 PIC cards with portraits, WhatsApp & Facebook links, plus Kulim address & Google Maps link, and bottom CTA returning to `/#sumbang`.

- [ ] **Step 2: Create `src/pages/terima-kasih.astro` and `src/scripts/receipt-app.ts`**

- `terima-kasih.astro`: Clean receipt layout (`noindex: true`) with loading state, verified receipt card (Status *Sumbangan Berjaya*, No. Rujukan Billplz, Tarikh/Masa MYT, Amaun Infaq, Caj FPX if any, Jumlah Dibayar, Nama Penderma, conditional **Niat Wakaf atas nama `[niat_name]`** + doa ringkas), Print/Save button, WhatsApp Share CTA, and safe fallback state if visited without valid Billplz params.
- `receipt-app.ts`: Parses `billplz[id]`, `billplz[paid]`, `billplz[paid_at]`, `billplz[x_signature]` from `window.location.search`. If `paid === 'false'`, redirects immediately to `/pembayaran-gagal`. Calls `GET /api/receipt?...`, populates DOM strictly via `textContent`, attaches `window.print()`, and fires Google Ads conversion (`gtag('event', 'conversion', { send_to: receipt.ads_conversion_send_to, value: receipt.donation_rm, currency: 'MYR', transaction_id: receipt.bill_id })`) **only when** `status === 'paid'`, `receipt.ads_conversion_send_to` is non-null, and `sessionStorage.getItem('gads_conv_' + receipt.bill_id)` is not yet set.

- [ ] **Step 3: Create `src/pages/pembayaran-gagal.astro` and `src/pages/404.astro`**

- `pembayaran-gagal.astro` (`noindex: true`): Reassuring message confirming no successful deduction, 1-click *Cuba Semula Sumbangan* (`/#sumbang`), Bank Islam `02057010044120` + DuitNow QR fallback, and direct WhatsApp PIC help (`+60 16-666 5073`).
- `404.astro` (`noindex: true`): Branded not-found page with links to `/` and `/projek`.

- [ ] **Step 4: Build and typecheck all 4 pages + 404**

Run (in `danasrai`): `npm run build` and `npm run check`
Expected: Exit 0; `dist/index.html`, `dist/projek/index.html`, `dist/terima-kasih/index.html`, `dist/pembayaran-gagal/index.html`, and `dist/404.html` all exist.

- [ ] **Step 5: Commit**

```powershell
git add src/pages/projek.astro src/pages/terima-kasih.astro src/pages/pembayaran-gagal.astro src/pages/404.astro src/scripts/receipt-app.ts
git commit -m "feat: add /projek, verified /terima-kasih receipt, /pembayaran-gagal, and 404 pages"
```

---

### Task 7: Security Headers, SEO Assets, Build Verification Tests & Operations Documentation

**Files:**
- Create: `danasrai/public/_headers`
- Create: `danasrai/public/robots.txt`
- Create: `danasrai/public/sitemap.xml`
- Create: `danasrai/public/og-image.jpg` (1200×630 optimized social preview image)
- Create: `danasrai/README.md`
- Create: `danasrai/SECURITY.md`
- Test: `danasrai/tests/ui-build.test.ts`

**Interfaces:**
- Consumes: Compiled `dist/` output from Tasks 5–6 and `public/_headers`.
- Produces: Production-ready security headers, SEO metadata, build-output security assertions, and complete operator runbook.

- [ ] **Step 1: Create `public/_headers`, `public/robots.txt`, `public/sitemap.xml`, and `public/og-image.jpg`**

- `public/_headers`:
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload`
  - `Content-Security-Policy`: `default-src 'self'; script-src 'self' https://www.googletagmanager.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://static.cloudflareinsights.com; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com https://www.google.com.my; connect-src 'self' https://www.google-analytics.com https://www.googleadservices.com https://googleads.g.doubleclick.net https://www.google.com https://cloudflareinsights.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests`
  - `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `COOP`, `CORP` (with `/_astro/*` immutable caching and `/og-image.jpg` `cross-origin`).
- `public/robots.txt`: allows `/` and `/projek`, disallows `/api/`, `/terima-kasih`, `/pembayaran-gagal`, points to `https://infaq.danasrai.com/sitemap.xml`.
- `public/sitemap.xml`: lists `https://infaq.danasrai.com/` and `https://infaq.danasrai.com/projek/`.
- `public/og-image.jpg`: 1200×630 social share preview image (< 150 KB).

- [ ] **Step 2: Write build & security verification tests in `danasrai/tests/ui-build.test.ts`**

```ts
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve(import.meta.dirname, '..', 'dist');

describe('built static output & CSP compliance', () => {
  const expectedPages = [
    'index.html',
    path.join('projek', 'index.html'),
    path.join('terima-kasih', 'index.html'),
    path.join('pembayaran-gagal', 'index.html'),
    '404.html',
  ];

  it('produces all 4 required pages plus 404', () => {
    for (const rel of expectedPages) {
      assert.equal(fs.existsSync(path.join(distDir, rel)), true, `Missing dist/${rel}`);
    }
  });

  it('contains no inline executable <script> blocks or unsafe-inline CSP directives', () => {
    const headers = fs.readFileSync(path.join(distDir, '_headers'), 'utf8');
    assert.equal(headers.includes("'unsafe-inline'"), false);
    assert.equal(headers.includes("'unsafe-eval'"), false);

    for (const rel of expectedPages) {
      const html = fs.readFileSync(path.join(distDir, rel), 'utf8');
      const inlineScripts = [...html.matchAll(/<script(?![^>]*\bsrc=)(?![^>]*application\/ld\+json)[^>]*>([\s\S]*?)<\/script>/gi)]
        .map((m) => m[1].trim())
        .filter((body) => body.length > 0);
      assert.deepEqual(inlineScripts, [], `Found inline script in dist/${rel}`);
    }
  });

  it('keeps Zakat CTA linked to muzakki.my and includes official Bank Islam account', () => {
    const home = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
    const projek = fs.readFileSync(path.join(distDir, 'projek', 'index.html'), 'utf8');
    assert.equal(home.includes('https://muzakki.my'), true);
    assert.equal(home.includes('02057010044120'), true);
    assert.equal(projek.includes('04/2017'), true);
    assert.equal(projek.includes('https://muzakki.my'), true);
  });
});
```

- [ ] **Step 3: Write `README.md` and `SECURITY.md`**

- `README.md`: Architecture summary, RM0/month stack, local dev (`npm run dev`, `npm run db:migrate:local`, `npm run preview`), Cloudflare D1 creation & migration commands, exact `wrangler secret put` list (`BILLPLZ_API_KEY`, `BILLPLZ_COLLECTION_ID`, `BILLPLZ_X_SIGNATURE_KEY`, `GOOGLE_SHEET_CSV_URL`, optional `GAS_LOG_WEBHOOK_URL`, `GAS_LOG_SECRET`), Google Sheet schema & monthly reconciliation workflow (`base_collected_rm` + `base_cutoff_iso`), 3-minute Apps Script installation guide, Billplz Sandbox → Production RM10 smoke-test checklist, and Phase 3 `danasrai.com` cutover steps.
- `SECURITY.md`: CSP policy, Billplz X-Signature HMAC-SHA256 verification, anti-SSRF controls, privacy guarantees (public feed vs private receipt), and idempotency guarantees.

- [ ] **Step 4: Run full verification suite (`build`, `check`, `test`)**

Run (in `danasrai`): `npm run build; npm run check; npm test`
Expected:
- `npm run build`: PASS (exit 0)
- `npm run check`: PASS (0 errors, 0 warnings)
- `npm test`: PASS (all 5 test suites pass, 0 failures)

- [ ] **Step 5: Commit**

```powershell
git add public/_headers public/robots.txt public/sitemap.xml public/og-image.jpg README.md SECURITY.md tests/ui-build.test.ts
git commit -m "chore: add strict CSP headers, SEO assets, build tests, and runbook docs"
```
