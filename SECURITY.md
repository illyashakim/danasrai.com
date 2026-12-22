# Dasar & Kawalan Keselamatan — `infaq.danasrai.com`

Dokumen ini merumuskan kawalan keselamatan yang dibina dalam portal Dana SRAI Kulim.

## 1. Keselamatan Integrasi Billplz
- **Pengasingan Kunci:** `BILLPLZ_API_KEY`, `BILLPLZ_COLLECTION_ID`, dan `BILLPLZ_X_SIGNATURE_KEY` disimpan hanya sebagai **Cloudflare Worker Secrets** yang disulitkan — tidak pernah wujud dalam kod sumber atau bundle pelayar.
- **Pengesahan X-Signature (HMAC-SHA256):**
  - `POST /api/billplz/callback` mengesahkan `x_signature` menggunakan perbandingan masa malar (*constant-time compare*) sebelum mengemas kini pangkalan data D1.
  - `GET /api/receipt` memerlukan parameter redirect bertandatangan daripada Billplz (`billplz[id]`, `billplz[paid_at]`, `billplz[paid]`, `billplz[x_signature]`) — menghalang orang luar daripada meneka `bill_id` untuk mengakses resit atau nama niat wakaf penderma lain.
- **Idempotency:** Kemas kini status `paid` menggunakan syarat `WHERE billplz_bill_id = ? AND status != 'paid'` supaya penghantaran semula webhook atau *race condition* redirect tidak pernah menggandakan jumlah kutipan atau baris Google Sheet.

## 2. Privasi Penderma & Pencegahan XSS
- Endpoint awam `GET /api/stats` hanya memulangkan `{ display_name, donation_sen, paid_at }` dan **tidak pernah** mendedahkan `donor_name`, `donor_email`, `donor_phone`, `niat_name`, atau `billplz_bill_id`.
- `display_name` dipendekkan secara automatik (contoh: `Ahmad F.`) atau digantikan kepada `Hamba Allah` jika penderma memilih mod anonim.
- Semua input pengguna dibersihkan daripada tag HTML dan aksara kawalan ASCII di pelayan (`src/lib/validation.ts`), dan semua data dinamik dipaparkan di pelayar menggunakan `textContent` sahaja (sifar `innerHTML`).

## 3. Kawalan Anti-SSRF & Sempadan Pihak Ketiga
- Pengambilan CSV Google Sheet (`GOOGLE_SHEET_CSV_URL`) mengesahkan protokol HTTPS, senarai putih hos Google (`docs.google.com`, `spreadsheets.google.com`, `*.googleusercontent.com` bagi redirect), *timeout* 5 saat, had muat turun 64 KB, dan had 3 redirect.
- Penghantaran log latar belakang Google Apps Script (`GAS_LOG_WEBHOOK_URL`) mengehadkan destinasi kepada `https://script.google.com`, menyertakan rahsia kongsi `GAS_LOG_SECRET`, mempunyai *timeout* 5 saat, dan dijalankan dalam `ctx.waitUntil()` supaya kegagalan Google tidak menjejaskan pembayaran.

## 4. Pengepala Keselamatan HTTP (`public/_headers`)
- **CSP Ketat:** Tiada `'unsafe-inline'` dan tiada `'unsafe-eval'`; skrip hanya dibenarkan daripada `'self'` serta domain rasmi Google Ads (`googletagmanager.com`, `googleadservices.com`, `googleads.g.doubleclick.net`) dan Cloudflare Web Analytics.
- Dilengkapi `HSTS` (`max-age=31536000; includeSubDomains; preload`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `COOP: same-origin`, dan `CORP: same-origin`.
