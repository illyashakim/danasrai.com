# Dana SRAI (`infaq.danasrai.com`) — Portal Infaq & Wakaf Pembinaan SRAI Kulim

Portal kutipan dana pembinaan rasmi bergaya **LaunchGood** bagi **Sekolah Rendah Islam Al-Islah (SRAI) Kulim** (`No. Pendaftaran JHEAIK: 04/2017`, Rangkaian Sekolah Musleh) — menggantikan WordPress + Elementor + WooCommerce dengan seni bina statik + edge yang pantas dan jimat kos.

Dibina dengan **kos operasi RM0/bulan** menggunakan ekosistem percuma **Astro 7 (`output: 'static'`) + Tailwind CSS v3 + Cloudflare Workers (Static Assets & API) + Cloudflare D1 (SQLite) + Billplz API v3 + Google Sheets (CSV)** (+ *hook* opsyenal **Google Apps Script** untuk bendahari/PIC).

---

## Pautan Rasmi & Sumber Projek

| Sumber | Pautan / Nilai |
| --- | --- |
| **Repositori GitHub** | https://github.com/illyashakim/danasrai.com |
| **Portal Baharu (Fasa 1)** | https://infaq.danasrai.com |
| **Domain Utama (Fasa 3 Cutover)** | https://danasrai.com • https://www.danasrai.com |
| **Portal Zakat Rasmi SRAI (Rebat LHDN 100%)** | https://muzakki.my (`Kod Ejen LZNK: ESA000092`) |
| **Akaun Bank Rasmi (Manual / QR)** | Bank Islam `02057010044120` (*Akaun Pembangunan SRAI Kulim*) |
| **WhatsApp Rasmi / Bantuan PIC** | `+60 16-666 5073` (https://wa.me/60166665073) |
| **Dokumen Reka Bentuk (Spec)** | [docs/superpowers/specs/2026-12-22-infaq-danasrai-design.md](./docs/superpowers/specs/2026-12-22-infaq-danasrai-design.md) |
| **Pelan Pelaksanaan (Plan)** | [docs/superpowers/plans/2026-12-22-infaq-danasrai-plan.md](./docs/superpowers/plans/2026-12-22-infaq-danasrai-plan.md) |
| **Dasar Keselamatan Siber** | [SECURITY.md](./SECURITY.md) |

---

## Ringkasan Ciri Utama & Peta Laman

1. **`/` — Halaman Kempen Utama (Gaya LaunchGood, Tema Indigo/Teal Padan Logo SRAI):**
   - **Split Hero & Galeri Tapak:** Lencana pengesahan `JHEAIK 04/2017` & Rangkaian Musleh, galeri foto kemajuan 2025–2026, serta kad kemajuan dana *sticky* dengan elemen `<progress>` patuh CSP.
   - **6 *Giving Levels* Berpandukan 1 Lot Wakaf = RM200:** `RM30`, `RM50`, `RM100`, **`RM200 ★ 1 Lot Wakaf (Paling Popular)`**, `RM600`, `RM1,000` + **Amaun Bebas (min RM10, maks RM30,000)**.
   - **Niat Wakaf Ibu Bapa / Arwah:** Penderma boleh meniatkan wakaf atas nama ibu bapa/arwah — nama niat hanya tertera pada resit peribadi `/terima-kasih` & log dalaman bendahari (dirahsiakan daripada suapan awam).
   - **Pilihan *Opt-In* Tanggung Caj FPX (`+RM1.50`):** Tidak ditanda secara lalai, dengan pecahan telus; bar kemajuan hanya mengira infaq teras (`donation_sen`).
   - **Pemisahan Zakat LHDN 100%:** Tab khusus **Zakat (Rebat LHDN)** menghala terus ke **`https://muzakki.my`** / JomZakat Kedah (`ESA000092`) — tidak pernah bercampur dengan borang Billplz pembinaan.
   - **Tab Kandungan:** *Kisah* (termasuk Bank Islam `02057010044120` salin 1-klik + DuitNow QR + 3 Hadis Sahih), *Perkembangan*, *Penderma Terkini* (*live* dari D1 dengan pilihan `Hamba Allah` / nama pendek), dan *Soalan Lazim & 4 PIC*.
   - **Bar Terapung Mudah Alih (*Sticky Mobile Bar*):** Akses pantas `%` terkumpul, butang **Sumbang Sekarang**, dan **Kongsi WhatsApp**.
2. **`/projek` — Halaman Khas Profil Sekolah & Projek Pembinaan:**
   - Rujukan lengkap untuk pewakaf nilai besar / korporat & kongsi WhatsApp: sejarah SRAI sejak 2016 (6 lot kedai → kompleks 4 tingkat), pengiktirafan JHEAIK `04/2017` & kecemerlangan UPKK/SPI/SPPIM, garis masa & galeri penuh, ketelusan saluran dana, 4 PIC, dan Google Maps.
3. **`/terima-kasih` — Resit Sah & Penjejakan Conversion:**
   - Pengesahan tandatangan **Billplz `x_signature` (HMAC-SHA256)** + penyelarasan automatik ke Billplz API jika pengguna tiba sebelum webhook (termasuk cubaan semula `failed → paid`).
   - Paparan resit boleh cetak/simpan PDF (kontras gelap-atas-putih khas `@media print`), doa niat wakaf/arwah, dan peristiwa *conversion* **Google Ads (`AW-17929551951`)** sekali sahaja bagi setiap `bill_id` (tanpa membocorkan parameter `x_signature` ke `page_location`).
4. **`/pembayaran-gagal` & `/404`:**
   - Halaman empati jika bayaran dibatalkan/gagal dengan butang cuba semula 1-klik, alternatif Bank Islam + DuitNow QR, dan pautan WhatsApp PIC.

---

## Teknologi Asas (*Tech Stack* — RM0/bulan)

| Lapisan | Teknologi | Peranan & Had Percuma |
| --- | --- | --- |
| **Frontend** | Astro 7 (`output: 'static'`) | 5 halaman HTML statik pantas (<100ms), `assetsInlineLimit: 0` |
| **Penggayaan** | Tailwind CSS v3 CLI (`build:css`) | `public/styles.css` diminifikasikan, sifar inline `<style>` / `style=` |
| **Hosting & API** | Cloudflare Workers (Static Assets + API) | Aset statik tanpa had + 100,000 panggilan `/api/*` sehari (RM0/bln) |
| **Database Live** | Cloudflare D1 (SQLite) | 5 juta bacaan/hari, 100k tulisan/hari, 5 GB storan (RM0/bln) |
| **Payment Gateway** | Billplz API v3 (FPX) | Caj transaksi FPX sahaja (Basic RM1.25 / Standard RM0.75 + SST) |
| **Mini CMS Angka Asas** | Google Sheets (*Publish to Web → CSV*) | Kemaskini dana asas, tarikh cutoff, % siap fizikal & banner tanpa kod |
| **Log Bendahari (Opsyenal)** | Google Apps Script (`ctx.waitUntil`) | Auto-rekod setiap bayaran `paid` & nama wakaf/arwah ke tab Sheet |
| **Ujian Automatik** | Node.js Test Runner (`node:test`) | 22 ujian merentasi 5 suit (Billplz, config, validation, Worker API, CSP) |

---

## Struktur Projek

```text
danasrai/
├── apps-script/
│   └── donation-logger.gs              # Skrip Google Apps Script (anti-formula injection)
├── docs/superpowers/
│   ├── specs/2026-12-22-infaq-danasrai-design.md
│   └── plans/2026-12-22-infaq-danasrai-plan.md
├── migrations/
│   └── 0001_init.sql                   # Skema jadual D1 `donations` + indeks
├── public/
│   ├── _headers                        # CSP ketat (sifar unsafe-inline/eval), HSTS, caching
│   ├── og-image.jpg                    # Kad pratonton WhatsApp/FB 1200x630 (119 KB)
│   ├── robots.txt & sitemap.xml        # Konfigurasi SEO
│   ├── scripts/gtag-init.js            # Pemula Google Ads pihak pertama (sanitasi URL resit)
│   └── images/                         # Logo SRAI, foto tapak 2025–2026, 4 PIC, DuitNow QR
├── src/
│   ├── components/                     # Header, HeroCampaign, CampaignTabs, DonationWidget, Footer
│   ├── data/campaign.ts                # Fakta institusi, Giving Levels, garis masa, galeri, PIC, FAQ
│   ├── layouts/Layout.astro            # Templat HTML, SEO/OG/JSON-LD, gtag
│   ├── lib/
│   │   ├── config.ts                   # Pengurai CSV, anti-SSRF Google Sheet, parser UTC ketat
│   │   ├── validation.ts               # Validasi borang, normalisasi telefon MY, privasi nama
│   │   ├── billplz.ts                  # Klien Billplz API v3 & pengesah HMAC-SHA256 X-Signature
│   │   └── donations-repo.ts           # Repositori D1 idempotent & GAS logger latar belakang
│   ├── pages/                          # index, projek, terima-kasih, pembayaran-gagal, 404
│   ├── scripts/                        # campaign-app.ts, receipt-app.ts (textContent sahaja)
│   ├── styles/global.css               # Tema Indigo/Teal SRAI, .srai-progress, @media print
│   ├── env.d.ts                        # Takrifan pemboleh ubah & binding Worker
│   └── worker.ts                       # Router API /api/stats, /api/donate, /api/billplz/callback, /api/receipt
├── tests/                              # 5 suit ujian (22 ujian)
├── google-sheet-template.csv           # Templat CSV untuk Google Sheets
├── wrangler.jsonc                      # Konfigurasi Worker, D1, observability & domain
├── SECURITY.md                         # Dokumentasi kawalan keselamatan
└── README.md                           # Dokumentasi ini
```

---

## Ringkasan 4 Endpoint Worker API (`/api/*`)

| Endpoint | Kaedah | Fungsi Utama |
| --- | --- | --- |
| `/api/stats` | `GET`, `HEAD` | Gabung `base_collected_rm` Google Sheet (*edge cache* 30m) + delta `donation_sen` D1 (`paid_at >= base_cutoff_utc`) + 20 *Penderma Terkini* tanpa PII (*edge cache* 60s). |
| `/api/donate` | `POST` | Sahkan input (RM10–RM30,000, telefon/emel, niat wakaf), semak binding fail-closed (`DB` & `BILLPLZ_X_SIGNATURE_KEY`), cipta bil Billplz v3, rekod `pending` di D1, pulangkan `checkout_url`. |
| `/api/billplz/callback` | `POST` | Terima webhook Billplz, sahkan `x_signature` (HMAC-SHA256), `collection_id`, dan `paid_amount >= total_sen`, kemas kini D1 secara *idempotent* (`WHERE status != 'paid'`), dan cetus Auto-Log GAS dalam `ctx.waitUntil()`. |
| `/api/receipt` | `GET` | Sahkan parameter redirect bertandatangan Billplz (`x_signature`), selaraskan *race condition* (`pending`/`failed` → `paid`) terus ke Billplz API jika perlu, pulangkan resit peribadi (`Cache-Control: no-store`). |

---

## Pembangunan Tempatan & Ujian

Prasyarat: **Node.js v22+** dan **npm**.

```powershell
# 1. Pasang pakej
npm install

# 2. Jalankan migrasi D1 tempatan
npm run db:migrate:local

# 3. Bina laman & pratonton penuh (Cloudflare Worker + Static Assets + D1 tempatan)
npm run preview

# 4. Semakan kualiti penuh (Build + Astro/Worker TypeScript Check + 22 Ujian)
npm run build
npm run check
npm test
```

---

## Pemasangan Cloudflare (`infaq.danasrai.com` — RM0/bulan)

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
> **Wajib di Billplz Dashboard (`Settings → Keys & Integration`):** Tandakan **"Enable XSignature Payment Completion"** supaya kedua-dua callback dan redirect mengandungi `x_signature`.

### 3. Auto-Deploy Melalui GitHub (Cloudflare Workers Builds)
1. Buka **Cloudflare Dashboard → Workers & Pages → Create → Workers → Connect to Git**.
2. Pilih repositori **`illyashakim/danasrai.com`** (cabang `main`).
3. Tetapkan **Build command:** `npm run build` dan **Deploy command:** `npx wrangler deploy`.
4. *(Disyorkan)* Tambah satu **Cloudflare WAF Free Rate Limiting Rule** pada laluan `POST /api/donate` (cth. 10 permintaan/minit per IP).

### 4. Google Ads Conversion Label (Opsyenal)
Tag asas **`AW-17929551951`** aktif secara lalai. Untuk mengaktifkan peristiwa *conversion* khusus pada `/terima-kasih`, tambah pemboleh ubah `GOOGLE_ADS_CONVERSION_LABEL` dalam `wrangler.jsonc` (`vars`) atau Cloudflare Dashboard — tidak perlu ubah kod.

---

## Penyelarasan Bulanan Google Sheet (Tanpa Kiraan Berganda)

Import `google-sheet-template.csv` ke Google Sheet baharu dan terbitkan melalui **File → Share → Publish to web → Comma-separated values (.csv)**.

Formula jumlah terkumpul di laman web:
```text
Jumlah Paparan = base_collected_rm (Google Sheet)
               + SUM(donation_sen D1 bagi status='paid' dan paid_at >= base_cutoff_iso)
```
Apabila bendahari menyelaraskan akaun bulanan (gabungan Bank Islam manual, DuitNow QR & Billplz lepas):
1. Kemas kini **`base_collected_rm`** dengan jumlah rasmi terkini.
2. Anjakkan **`base_cutoff_iso`** kepada tarikh & masa penyelarasan **dengan zon masa eksplisit** (contoh: `2027-01-31T23:59:59+08:00` atau format `Z`).
3. Kemas kini **`last_updated_label`** (contoh: `Januari 2027`).

---

## Pemasangan Auto-Log Google Apps Script (3 Minit, Opsyenal)

1. Buka Google Sheet Dana SRAI → **Extensions → Apps Script**.
2. Tampal seluruh kod daripada [`apps-script/donation-logger.gs`](./apps-script/donation-logger.gs).
3. Di **Project Settings → Script Properties**, tambah `GAS_LOG_SECRET` (nilai rawak yang sama dengan Cloudflare Secret `GAS_LOG_SECRET`).
4. Klik **Deploy → New deployment → Web app** (*Execute as: Me*, *Who has access: Anyone*).
5. Simpan URL Web App (`https://script.google.com/macros/s/.../exec`) ke `GAS_LOG_WEBHOOK_URL` di Cloudflare. Jika Google Apps Script tidak dipasang atau gagal seketika, transaksi Billplz dan laman web kekal beroperasi 100% normal.

---

## Senarai Semak Pelancaran (Sandbox → Live → Cutover `danasrai.com`)

1. **Fasa 1 — Ujian Sandbox (`BILLPLZ_ENV = "sandbox"`):**
   - Deploy dengan `npm run deploy` ke `https://infaq.danasrai.com`.
   - Uji bayaran berjaya & gagal di Billplz Sandbox; sahkan D1, `/terima-kasih` (termasuk cetakan PDF & DevTools Console CSP), `/pembayaran-gagal`, suapan *Penderma Terkini*, dan baris baharu tab `Rekod Billplz` Google Sheet.
2. **Fasa 2 — Pelancaran Live (`infaq.danasrai.com`):**
   - Tukar `BILLPLZ_ENV` kepada `"production"` dalam `wrangler.jsonc`, masukkan kunci pengeluaran Billplz melalui `wrangler secret put`, dan `npm run deploy`.
   - Lakukan ujian derma sebenar **RM10** untuk pengesahan penuh.
3. **Fasa 3 — Penamatan WordPress (`danasrai.com`):**
   - Apabila pihak SRAI bersedia menamatkan hosting WordPress, tambah `{ "pattern": "danasrai.com", "custom_domain": true }` dan `{ "pattern": "www.danasrai.com", "custom_domain": true }` dalam `wrangler.jsonc` *(atau tetapkan Cloudflare Redirect Rule `danasrai.com/*` → `https://infaq.danasrai.com`)* sambil mengekalkan `infaq.danasrai.com` aktif selama-lamanya agar pautan iklan & WhatsApp lama tidak pernah putus.
