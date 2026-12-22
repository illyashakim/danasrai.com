# Dana SRAI (`infaq.danasrai.com`) — Portal Infaq & Wakaf Pembinaan SRAI Kulim

Portal kutipan dana pembinaan rasmi bagi **Sekolah Rendah Islam Al-Islah (SRAI) Kulim** (`No. Pendaftaran JHEAIK: 04/2017`, Rangkaian Sekolah Musleh).

Dibina dengan **kos operasi RM0/bulan** menggunakan **Astro 7 (output statik) + Tailwind CSS + Cloudflare Workers + Cloudflare D1 (SQLite) + Billplz API v3 + Google Sheets** (+ *hook* opsyenal Google Apps Script untuk bendahari).

---

## Ringkasan Ciri Utama

1. **Pengalaman Kempen Gaya LaunchGood (`/`):**
   - Split Hero dengan galeri foto tapak 2025–2026 & kad progress *sticky*.
   - **6 *Giving Levels* berpandukan 1 Lot Wakaf = RM200** (`RM30`, `RM50`, `RM100`, `RM200 ★ Paling Popular`, `RM600`, `RM1,000`) + **Amaun Bebas (min RM10)**.
   - Pilihan **Niat Wakaf atas nama Ibu / Bapa / Arwah** (dipaparkan pada resit peribadi `/terima-kasih`, dirahsiakan daripada suapan awam).
   - Pilihan *opt-in* **Tanggung Caj FPX (+RM1.50)** dengan pecahan telus.
   - **Pemisahan Zakat LHDN 100%:** Tab khusus Zakat menghala terus ke **`https://muzakki.my`** (Wakil Amil Rasmi LZNK `ESA000092`) — tidak pernah bercampur dengan Billplz pembangunan.
   - Tab **Penderma Terkini (*Supporters*)** secara *live* dari D1 dengan kawalan privasi (*Hamba Allah* / nama ringkas).
2. **Halaman Khas Profil Sekolah & Projek (`/projek`):** Sejarah SRAI sejak 2016, pengiktirafan JHEAIK & Musleh, garis masa & galeri penuh, ketelusan Bank Islam (`02057010044120`) + DuitNow QR, dan 4 PIC rasmi.
3. **Resit Sah (`/terima-kasih`) & Halaman Gagal (`/pembayaran-gagal`):**
   - Pengesahan tandatangan **Billplz `x_signature` (HMAC-SHA256)** + pengendalian *race condition* jika penderma tiba sebelum webhook.
   - Penjejakan *conversion* **Google Ads (`AW-17929551951`)** sekali sahaja bagi setiap `bill_id`.

---

## Pembangunan Tempatan & Ujian

Prasyarat: **Node.js v22+** dan **npm**.

```powershell
# 1. Pasang pakej
npm install

# 2. Jalankan migrasi D1 tempatan
npm run db:migrate:local

# 3. Bina laman & uji Worker + Static Assets secara tempatan
npm run preview

# 4. Semakan penuh (Build + Astro/Worker TypeScript Check + 5 Suit Ujian)
npm run build
npm run check
npm test
```

---

## Pemasangan Cloudflare (RM0/bulan)

### 1. Cipta Pangkalan Data D1 & Jalankan Migrasi
```powershell
npx wrangler login
npx wrangler d1 create danasrai-db
```
Salin `database_id` yang dipaparkan ke dalam `wrangler.jsonc` (menggantikan `REPLACE_WITH_D1_DATABASE_ID`), kemudian jalankan migrasi jauh:
```powershell
npm run db:migrate:remote
```

### 2. Tetapkan Rahsia Cloudflare (*Secrets*)
```powershell
npx wrangler secret put BILLPLZ_API_KEY
npx wrangler secret put BILLPLZ_COLLECTION_ID
npx wrangler secret put BILLPLZ_X_SIGNATURE_KEY
npx wrangler secret put GOOGLE_SHEET_CSV_URL

# Opsyenal: Aktifkan Auto-Log transaksi berjaya ke Google Sheet bendahari
npx wrangler secret put GAS_LOG_WEBHOOK_URL
npx wrangler secret put GAS_LOG_SECRET
```
> **Penting di Billplz Dashboard (`Settings → Keys & Integration`):** Pastikan pilihan **"Enable XSignature Payment Completion"** ditandakan supaya kedua-dua callback dan redirect mengandungi `x_signature`.

### 3. Google Ads Conversion Label (Opsyenal)
Tag asas `AW-17929551951` telah aktif secara lalai. Untuk mengaktifkan peristiwa *conversion* khusus pada `/terima-kasih`, tambah pemboleh ubah `GOOGLE_ADS_CONVERSION_LABEL` dalam `wrangler.jsonc` (`vars`) atau Cloudflare Dashboard (tiada ubah kod diperlukan).

---

## Penyelarasan Bulanan Google Sheet (Tanpa Kiraan Berganda)

Import `google-sheet-template.csv` ke Google Sheet baharu dan terbitkan melalui **File → Share → Publish to web → Comma-separated values (.csv)**.

Formula jumlah terkumpul di laman web ialah:
```text
Jumlah Paparan = base_collected_rm (Google Sheet)
               + SUM(donation_sen D1 bagi status='paid' dan paid_at >= base_cutoff_iso)
```
Apabila bendahari menyelaraskan akaun bank bulanan (termasuk Bank Islam manual, DuitNow QR dan Billplz lepas):
1. Kemas kini **`base_collected_rm`** dengan jumlah terkini rasmi.
2. Anjakkan **`base_cutoff_iso`** kepada tarikh & masa penyelarasan (contoh: `2027-01-31T23:59:59+08:00`).
3. Kemas kini **`last_updated_label`** (contoh: `Januari 2027`).

---

## Pemasangan Auto-Log Google Apps Script (3 Minit, Opsyenal)

1. Buka Google Sheet Dana SRAI → **Extensions → Apps Script**.
2. Tampal seluruh kod daripada [`apps-script/donation-logger.gs`](./apps-script/donation-logger.gs).
3. Di **Project Settings → Script Properties**, tambah `GAS_LOG_SECRET` (nilai rawak yang sama dengan Cloudflare Secret).
4. Klik **Deploy → New deployment → Web app** (*Execute as: Me*, *Who has access: Anyone*).
5. Simpan URL Web App tersebut ke `GAS_LOG_WEBHOOK_URL` di Cloudflare. Jika Google Apps Script tidak dipasang atau terganggu, transaksi Billplz dan laman web tetap berfungsi 100% normal.

---

## Senarai Semak Pelancaran (Sandbox → Live → Cutover `danasrai.com`)

1. **Ujian Sandbox (`BILLPLZ_ENV = "sandbox"`):**
   - Deploy dengan `npm run deploy` ke `https://infaq.danasrai.com`.
   - Uji transaksi berjaya & gagal di Billplz Sandbox; sahkan D1, `/terima-kasih`, `/pembayaran-gagal`, suapan *Penderma Terkini*, dan tab `Rekod Billplz` Google Sheet.
2. **Pelancaran Live (`infaq.danasrai.com`):**
   - Tukar `BILLPLZ_ENV` kepada `"production"` dalam `wrangler.jsonc`, masukkan kunci pengeluaran Billplz via `wrangler secret put`, dan `npm run deploy`.
   - Lakukan ujian derma sebenar **RM10** untuk pengesahan penuh.
3. **Fasa 3 — Penamatan WordPress (`danasrai.com`):**
   - Apabila pihak SRAI bersedia menamatkan hosting WordPress, tambah `{ "pattern": "danasrai.com", "custom_domain": true }` dan `{ "pattern": "www.danasrai.com", "custom_domain": true }` dalam `wrangler.jsonc` *(atau tetapkan Cloudflare Redirect Rule `danasrai.com/*` → `https://infaq.danasrai.com`)* sambil mengekalkan `infaq.danasrai.com` aktif agar pautan iklan & WhatsApp lama tidak pernah putus.
