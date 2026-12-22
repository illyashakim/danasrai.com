# Design Document: Revamp Portal Kutipan Dana SRAI Kulim (`infaq.danasrai.com`)

**Tarikh:** 22 Disember 2026  
**Status:** Sedia untuk semakan & kelulusan *(lulus semakan teknikal)*  
**Domain Sasaran (Fasa 1):** `https://infaq.danasrai.com` *(Subdomain bebas; WordPress di `danasrai.com` kekal aktif tanpa gangguan sehingga fasa cutover)*  
**Institusi:** Sekolah Rendah Islam Al-Islah (SRAI) Kulim — Pendaftaran JHEAIK `04/2017` (Rangkaian Musleh)  
**Repositori / Folder Sasaran:** Projek baharu berasingan (cth. `c:\Users\illyashakim\OneDrive - Straits Orthopaedics (MFG) Sdn Bhd\Documents\1_Personal\#Project\danasrai`), **tidak mengubah** repositori `muzakki`.

---

## 1. Intent & Why

`danasrai.com` kini berjalan di atas **WordPress + Elementor + WooCommerce + Billplz** dengan:
- Kos penyelenggaraan dan hosting WordPress yang tinggi berbanding kekerapan perubahan kandungan (kandungan jarang dikemas kini, dan perubahan kecil boleh dibuat melalui prompt + deploy).
- Masa respon pelayan origin yang perlahan (~3 saat pada semakan semasa).
- Aliran derma melalui troli WooCommerce (`/sedekah/?add-to-cart=...`) yang terasa berat dan panjang di telefon pintar.

**Matlamat utama revamp:** Memindahkan kutipan dana pembinaan kompleks baharu SRAI Kulim (sasaran **RM7.25 juta**) ke satu portal moden bertaraf **RM0/bulan** yang pantas, berfokus penukaran gaya **LaunchGood.com**, menyokong bayaran terus **Billplz FPX**, dan memaparkan jumlah kutipan serta suapan penderma terkini yang realistik dan boleh dipercayai.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
1. **Kos operasi RM0/bulan** menggunakan pelan percuma Cloudflare Workers (Static Assets + API), Cloudflare D1 (SQLite), dan Google Sheets.
2. **Pengalaman menderma gaya LaunchGood** yang pantas (<100ms untuk aset statik), mesra telefon pintar, dan memadankan identiti visual dengan logo rasmi SRAI Kulim.
3. **Aliran Billplz API v3 *on-page*** — penderma memilih tingkat sumbangan (*Giving Levels* berasaskan **1 Lot Wakaf = RM200**) atau amaun bebas (min RM10), menambah opsyen tanggung caj FPX (+RM1.50), mengisi niat wakaf (termasuk atas nama ibu bapa/arwah), terus ke FPX, dan kembali ke resit `/terima-kasih` yang disahkan.
4. **Data kutipan realistik & *social proof*:** Paparan jumlah dana keseluruhan hasil gabungan **nilai asas Google Sheet** (dana terdahulu + bank-in manual Bank Islam + DuitNow QR) **+ transaksi Billplz berjaya dalam Cloudflare D1**, beserta suapan **Penderma Terkini** yang menjaga privasi.
5. **Pemisahan fiqh/cukai yang tepat:** Niat Wakaf/Infaq melalui Billplz dipisahkan secara jelas daripada bayaran **Zakat Kedah (Rebat LHDN 100%)**, yang dihalakan terus ke saluran rasmi Wakil Amil SRAI Kulim (`https://muzakki.my`, Kod Ejen `ESA000092`).
6. **Halaman khas `/projek`** untuk penderma nilai besar / korporat menyemak profil sekolah, pengiktirafan, garis masa, galeri tapak, dan 4 PIC tanpa memberatkan halaman kempen utama (`/`).
7. **Sokongan terbina Auto-Log ke Google Sheet (Apps Script)** secara opsyenal dan *fail-safe* di latar belakang untuk memudahkan bendahari dan PIC memantau transaksi dan senarai nama wakaf/arwah.
8. **Kesinambungan pemasaran:** Mengekalkan tag Google Ads (`AW-17929551951`) dengan penjejakan *conversion* yang tepat pada `/terima-kasih`.

### Non-Goals (Fasa 1)
- Sistem CMS/admin panel web khas untuk menyunting teks atau memuat naik gambar (perubahan minor dibuat melalui prompt & deploy).
- Akaun log masuk penderma (*donor portal* / sejarah derma peribadi).
- Langganan derma bulanan berulang (*recurring auto-debit*).
- Platform berbilang kempen (*multi-campaign marketplace*) — portal ini khusus untuk kempen Dana Pembinaan SRAI Kulim.
- Pemprosesan Zakat melalui Billplz (Zakat diurus oleh LZNK melalui `muzakki.my`).

### Anti-Goals (Kegagalan Kritikal yang Mesti Dielakkan)
- **Pengiraan berganda (*double-counting*)** apabila webhook Billplz dihantar semula atau penderma memuat semula `/terima-kasih`.
- **Kebocoran PII / privasi:** Mendedahkan emel, nombor telefon, nama penuh (jika memilih *Hamba Allah*), atau nama arwah/ibu bapa penderma pada endpoint awam (`/api/stats`) atau membenarkan orang lain mengimbas `/api/receipt?bill_id=...` tanpa tandatangan sah.
- **Kegagalan kutipan akibat servis sampingan:** Laman atau proses bayaran tergendala hanya kerana Google Sheet atau Google Apps Script perlahan/terputus.
- **Kekeliruan resit LHDN:** Memberi tanggapan bahawa derma Wakaf/Infaq melalui Billplz layak mendapat resit rebat cukai Zakat LHDN 100%.
- **Gangguan servis sedia ada:** Mengubah atau menjejaskan `danasrai.com` (WordPress) atau repositori `muzakki.my`.

---

## 3. Constraints & Institutional Facts

### Infrastruktur & Keselamatan
- **Domain:** `danasrai.com` sudah berada di bawah DNS/proksi **Cloudflare**. Fasa 1 menggunakan Custom Domain `infaq.danasrai.com` dalam `wrangler.jsonc`.
- **Had Percuma Cloudflare:**
  - Workers Free: 100,000 permintaan API/hari (fail statik melalui Static Assets tidak menggunakan kuota panggilan Worker).
  - D1 Free: 5 juta bacaan baris/hari, 100,000 tulisan baris/hari, 5 GB storan.
- **Keselamatan Web:**
  - Pengepala keselamatan gred produksi (`HSTS`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `CSP` ketat — membenarkan skrip pihak pertama `'self'` dan domain rasmi Google Ads `https://www.googletagmanager.com` / `https://www.googleadservices.com` / `https://googleads.g.doubleclick.net` tanpa `'unsafe-eval'`).
  - Pengesahan **Billplz X-Signature (HMAC-SHA256)** pada kedua-dua callback webhook dan parameter redirect.
  - Kawalan **Anti-SSRF** bagi pautan CSV Google Sheet (hanya `https://docs.google.com/spreadsheets/...`, semakan redirect hos Google, *timeout* 5 saat, had saiz 64 KB — mengikut pola `muzakki.my`).
  - Penguncian domain pautan luar (*allowlist* untuk `muzakki.my`, `billplz.com`, `billplz-sandbox.com`, `wa.me`, `sraikulim.edu.my`, Facebook/YouTube rasmi).

### Fakta Rasmi Institusi (Disahkan daripada `danasrai.com` & `muzakki.my`)
- **Nama Rasmi:** Sekolah Rendah Islam Al-Islah (SRAI), Kulim (ditubuhkan 2016, rangkaian Musleh, berdaftar dengan JHEAIK di bawah Enakmen Pengawalan Sekolah-Sekolah Agama Islam 1988, **No. Pendaftaran: `04/2017`**).
- **Sasaran Dana:** `RM7,250,000` (RM7.25 juta). Nilai rujukan awal sebelum kemaskini Google Sheet: `RM4,016,613.76` (55%), status binaan fizikal `85%`.
- **Kadar Lot Wakaf:** `RM200 / lot`.
- **Saluran Manual (Fallback):**
  - Akaun Bank Islam: **`02057010044120`** (*Akaun Pembangunan SRAI Kulim*).
  - DuitNow QR rasmi (`QR-Akaun-Pembangunan-SRAI-Kulim.jpeg`).
- **Saluran Zakat (Rebat LHDN 100%):** Wakil Amil Rasmi LZNK SRAI Kulim (`Kod Ejen: ESA000092`) → `https://muzakki.my` (dan JomZakat Kedah).
- **4 Orang PIC Rasmi:**
  1. Hafiz Kassim (`https://wa.me/60195041921`, FB `muhammadhafizkassim`)
  2. Raja Nor Azrin (`https://wa.me/60107601090`, FB `RajaNorAzrinRajaYunus`)
  3. Saif Khalid (`https://wa.me/60132002850`, FB `saifarrahman.khalid`)
  4. Illyas Hakim (`https://wa.me/60166665073`, FB `ex001slvr`)
- **Alamat & Pautan Rasmi:** No. 132, Jalan Putra 8, Pusat Perniagaan Putra, Kelang Lama, 09000 Kulim, Kedah; Telefon `+60 16-666 5073`; Web `https://sraikulim.edu.my/`; FB Projek `https://www.facebook.com/projeksraikulim/`; FB Sekolah `https://www.facebook.com/SRAIKULIM/`; YouTube `https://www.youtube.com/channel/UCx-mPwgncB4HPUt7IRrDkWA`.
- **Aset Visual Sedia Ada:** Logo rasmi SRAI (`logo-danasrai.png`, `Logo-SRAI-Wide.png`, `Dana-Srai-Logo-White.png`), foto kemajuan tapak (Nov 2025, Feb 2026, Jul 2026), potret 4 PIC, dan imej QR rasmi tersedia untuk dimuat turun dan dioptimumkan terus ke dalam `public/images/` projek baharu.
- **Penjejakan Iklan:** Google Ads Tag `AW-17929551951`.

---

## 4. Approaches Considered & Selection

| Pendekatan | Ringkasan | Trade-off Utama | Keputusan |
| :--- | :--- | :--- | :--- |
| **Pendekatan A + Auto-Log GAS *(Dipilih)*** | **Astro Statik + Cloudflare Workers API (`/api/*`) + Cloudflare D1 + Google Sheet (nilai asas) + *hook* latar belakang opsyenal ke Google Apps Script** | Perlu 1 migrasi D1 & 4–5 Cloudflare Secrets; angka progress & suapan penderma dimuat melalui `/api/stats` (~100ms selepas HTML). Menjimatkan kuota Worker (aset statik tanpa had), sangat pantas (<50ms API), selamat (X-Signature), sekeluarga dengan `muzakki.my`, dan memberi UX terbaik untuk penderma **serta** bendahari/PIC (rekod transaksi & niat wakaf automatik masuk Google Sheet tanpa menjejaskan kelajuan laman). | **Dipilih** |
| **Pendekatan B: Astro SSR Penuh + D1** | Setiap paparan `/`, `/projek`, `/terima-kasih` dijana di Worker (`output: 'server'`). | Sifar *loading state* di browser, tetapi setiap kunjungan makan kuota panggilan Worker Free (100k/hari), lebih sensitif kepada *cache miss* Google Sheet, dan berbeza daripada pola terbukti `muzakki.my`. | Ditolak |
| **Pendekatan C: 100% Statik + Pautan Billplz Open Collection** | Butang derma terus membuka borang luaran di `billplz.com`, sifar API/DB. | Tidak menyokong borang *on-page* ala LaunchGood, pilihan niat wakaf pada resit `/terima-kasih`, *conversion tracking* tepat, atau suapan *Penderma Terkini*. | Ditolak |
| **Pendekatan D: Google Apps Script sebagai Backend Utama** | Gantikan Worker + D1 dengan GAS Web App `doPost`/`doGet`. | *Cold start* 2–5 saat menjejaskan penukaran mudah alih, 302 redirect & had *header* berisiko menggagalkan webhook Billplz, tiada *edge cache*, had ~30 panggilan serentak. | Ditolak |

---

## 5. Product, UX & Architecture Specification

### 5.1 Identiti Visual & Tema (Islamik Moden Padan Logo SRAI)
Berdasarkan semakan terus terhadap logo rasmi SRAI Kulim (`logo-danasrai.png` — Biru Indigo/Navy pekat, Turquoise/Teal, Putih):
- **Latar Utama:** Putih bersih & *warm alabaster* (`#FBFBF9` / `#FFFFFF`) — mencontohi kejelasan dan keterbukaan halaman kempen LaunchGood.
- **Warna Utama (Kepercayaan / Institusi):** **Biru Indigo/Navy SRAI** (`#1E2A78` / `#17205E`) untuk header, lencana rasmi, teks penekanan, dan latar seksyen bertekstur corak geometri Islamik halus.
- **Warna Aksi & Progress Bar:** **Teal/Turquoise SRAI** (`#0D9488` → `#14B8A6`, serasi dengan gelang luar `#2ABFC2` logo) untuk bar kemajuan, butang utama *Sumbang Sekarang*, dan status aktif.
- **Aksen Emas Lembut:** **Amber/Gold** (`#D97706` / `#FEF3C7`) khusus untuk lencana *"⭐ Paling Popular • 1 Lot Wakaf"* dan amaran mendesak (*urgency pill*).
- **Tipografi:** `Plus Jakarta Sans` (tajuk & angka `tabular-nums`) + `Inter` (teks bacaan).

### 5.2 Peta Laman (4 Halaman + 404)

#### 1. `/` — Halaman Kempen Utama (Gaya LaunchGood)
- **Bar Pengumuman Dinamik (Opsyenal dari Google Sheet):** Boleh dihidupkan/dimatikan untuk seruan mendesak atau kempen khas (cth. Ramadan / Jumaat).
- **Header Ringkas & Bersih:** Logo rasmi SRAI + pautan `Kempen`, `Tentang Projek` (`/projek`), `Bayar Zakat` (`https://muzakki.my`), dan butang `Sumbang Sekarang`.
- **Split Hero (2 Kolum di Desktop, Bertingkat di Mudah Alih):**
  - *Kiri:* Lencana pengesahan (*Berdaftar JHEAIK 04/2017 • Rangkaian Musleh*), tajuk kempen yang menyentuh emosi (*"Bina Sekolah, Bina Generasi — Dana Pembinaan Kompleks Baharu SRAI Kulim"*), dan **galeri media utama** (foto/video tapak pembinaan terkini 2026 dengan *thumbnail strip* dan pautan ke video perkembangan).
  - *Kanan (Sticky Progress & Action Card di Desktop):*
    - Jumlah terkumpul besar (`RM4,016,613.76`, `tabular-nums`) daripada sasaran `RM7,250,000`.
    - Bar kemajuan Teal + peratusan (`55%`) + *urgency pill* daripada Google Sheet (cth. *"85% binaan fizikal siap • Dana kritikal"*).
    - Ringkasan 3 metrik padat: **% Terkumpul**, **Baki Diperlukan**, **% Binaan Siap**.
    - Butang utama besar **`Sumbang Sekarang`** (tatal lancar / buka panel *checkout*) + butang **`Kongsi`** (WhatsApp pra-isi mesej, Facebook, Salin Pautan).
- **Kawasan Kandungan Utama (2 Kolum di Desktop):**
  - *Kiri — Tab Gaya LaunchGood:*
    1. **Kisah (*Story*):** Ringkasan padat kenapa pembinaan ini mendesak (6 lot kedai sempit sejak 2016 → bangunan kekal 4 tingkat), pautan *"Baca Profil Penuh Sekolah & Projek →"* ke `/projek`, 3 hadis sahih pilihan berkaitan sedekah/wakaf, dan kad **Saluran Alternatif (Bank Islam `02057010044120` dengan butang salin 1-klik + imej DuitNow QR boleh dibesarkan)**.
    2. **Perkembangan (*Updates*):** Garis masa kronologi pembinaan (daripada tapak asas hingga perkembangan 2026) beserta grid foto tapak terbaru + pautan ke FB Rasmi `projeksraikulim`.
    3. **Penderma Terkini (*Supporters*):** Suapan *real-time* 20 transaksi Billplz berjaya terkini dari D1 (cth. *"Ahmad F. menyumbang RM200 (1 Lot Wakaf) • 5 minit lalu"*, *"Hamba Allah menyumbang RM50 • 18 minit lalu"*). Jika belum ada rekod Billplz baru, papar mesej mesra mengajak menjadi penderma terawal hari ini.
    4. **Soalan Lazim & PIC (*FAQ*):** FAQ elak scam (penjelasan nama "Billplz Sdn Bhd" di skrin bank), akaun Bank Islam, penjelasan Zakat LHDN → `muzakki.my`, serta kad 4 PIC rasmi dengan butang terus ke WhatsApp.
  - *Kanan (Sticky Giving Levels & Checkout Card di Desktop):*
    - **Suis Jenis Sumbangan (2 Tab Jelas):**
      - **Tab 1: Infaq / Wakaf Pembinaan *(Billplz FPX)*** — aktif secara lalai.
      - **Tab 2: Zakat (Rebat LHDN 100%)** — memaparkan penerangan ringkas bahawa bayaran Zakat memerlukan resit rasmi LZNK dan menyediakan CTA besar terus ke **`https://muzakki.my`** (Wakil Amil SRAI Kulim `ESA000092`). *Tiada borang Billplz dalam tab ini.*
    - **6 Kad *Giving Levels* (Psikologi LaunchGood berpandukan 1 Lot Wakaf = RM200) + Amaun Bebas:**
      1. **`RM30`** — *Infaq Pembinaan* (Batu bata & bahan asas)
      2. **`RM50`** — *¼ Lot Wakaf* (Sokong ruang belajar murid)
      3. **`RM100`** — *½ Lot Wakaf* (Separuh lot pembinaan kelas)
      4. **`RM200`** — ⭐ **1 Lot Wakaf *(Paling Popular — pra-pilih)*** (Menaja 1 lot penuh kompleks SRAI)
      5. **`RM600`** — *3 Lot Wakaf* (Sumbangan keluarga / berkumpulan)
      6. **`RM1,000`** — *5 Lot Wakaf Pembinaan* (Penaja utama generasi Qurani)
      7. **Amaun Bebas** — kotak input tersuai (**min RM10**, maks RM30,000 mengikut had FPX B2C).
    - **Borang Checkout Ringkas (Terus dalam kad / modal lancar bila klik teruskan):**
      - **Opsyen Niat Wakaf:** Pilihan radio — *(a) Diri Sendiri & Keluarga* atau *(b) Wakaf atas nama Ibu / Bapa / Arwah* (membuka input teks opsyenal `niat_name`, maks 120 aksara; dengan nota privasi bahawa nama niat hanya tertera pada resit peribadi, tidak dipaparkan di suapan awam).
      - **Opsyen Tanggung Caj FPX:** Kotak tanda *opt-in* (tidak ditanda secara lalai — telus 100%, *builder* pastikan pecahan amaun sentiasa jelas): *"Tambah RM1.50 untuk tanggung caj FPX supaya 100% infaq sampai ke SRAI"* → memaparkan ringkasan langsung (*Infaq: RM200.00 + Caj FPX: RM1.50 = Jumlah: RM201.50*).
      - **Maklumat Penderma:** Nama Penuh *(wajib)*, Emel *(wajib jika tiada telefon)*, No. Telefon Malaysia *(wajib jika tiada emel; format dinormalisasi ke `60...` untuk Billplz)*.
      - **Kawalan Privasi Suapan Awam:** Kotak tanda *"Sembunyikan nama saya di senarai Penderma Terkini (papar sebagai 'Hamba Allah')"*. Jika tidak ditanda, sistem hanya memaparkan nama pertama + huruf awal nama kedua (cth. `Ahmad F.`), **tidak pernah** memaparkan nama penuh, emel, telefon, atau nama niat arwah.
      - **Butang Utama:** `Teruskan ke Pembayaran FPX (RM200.00)` dengan ikon keselamatan & logo kecil Billplz.
- **Sticky Mobile Bottom Bar (`< 1024px`):** Bar tetap di bahagian bawah skrin telefon memaparkan progress `%` ringkas, butang **`Sumbang Sekarang`**, dan butang **`Kongsi WhatsApp`**.

#### 2. `/projek` — Halaman Profil Sekolah & Projek Pembinaan
- Direka khusus untuk penderma nilai besar, syarikat/korporat, dan pautan rujukan WhatsApp:
  - Profil penuh SRAI Kulim (sejarah 2016 di 6 lot kedai Pusat Perniagaan Putra, status Sekolah Rangkaian Musleh, No. Pendaftaran JHEAIK `04/2017`, kecemerlangan UPKK/SPI/SPPIM).
  - Pelan & fasa pembinaan kompleks baharu beserta garis masa lengkap dan **galeri foto tapak penuh** (termasuk perkembangan Feb & Jul 2026).
  - Ketelusan kewangan: Sasaran RM7.25 juta, kemajuan semasa (disegerakkan dari `/api/stats`), saluran rasmi (Billplz, Bank Islam `02057010044120`, DuitNow QR, Wakil Amil Zakat `muzakki.my`).
  - Profil lengkap 4 PIC dengan foto, peranan, pautan WhatsApp & Facebook, serta alamat & pautan Google Maps sekolah.
  - Banner CTA di bahagian bawah mengajak kembali ke `/` (atau terus memilih lot wakaf).

#### 3. `/terima-kasih` — Halaman Resit Sah & Penjejakan Conversion
- Menerima parameter redirect rasmi Billplz (`billplz[id]`, `billplz[paid]`, `billplz[paid_at]`, `billplz[x_signature]`).
- Memanggil `GET /api/receipt` dengan parameter bertandatangan tersebut:
  - Jika `paid === 'false'`, terus *redirect* pengguna ke `/pembayaran-gagal`.
  - Jika `x_signature` sah dan bayaran disahkan **`paid`**, memaparkan:
    - Kad resit kemas: Status *Sumbangan Berjaya*, No. Rujukan Billplz, Tarikh/Masa (MYT), Amaun Infaq (+ Caj FPX jika dipilih), Nama Penderma, dan jika diisi — **Niat Wakaf atas nama `[niat_name]`** disertai doa ringkas yang menyentuh hati (*"Semoga menjadi pahala jariah yang berterusan..."*).
    - Butang **Cetak / Simpan Resit** (`window.print()` dengan `@media print` kemas) dan butang **Kongsi Kempen di WhatsApp** untuk menggandakan impak.
    - Mencetuskan peristiwa conversion **Google Ads (`AW-17929551951`)** **sekali sahaja** bagi setiap `bill_id` (menggunakan `transaction_id: bill_id` + pengawal `sessionStorage` supaya *refresh* tidak menggandakan conversion).
  - Jika pengguna membuka `/terima-kasih` tanpa parameter sah, memaparkan mesej ringkas dengan pautan kembali ke `/`.

#### 4. `/pembayaran-gagal` — Halaman Bayaran Tidak Berjaya / Dibatalkan
- Nada empati dan menenangkan: menjelaskan tiada potongan dibuat (atau jika terpotong, bank akan pulangkan automatik mengikut prosedur FPX).
- Butang 1-klik **Cuba Semula Sumbangan** (kembali ke `/#sumbang`).
- Pilihan alternatif segera: Akaun Bank Islam `02057010044120` (butang salin) + DuitNow QR + pautan WhatsApp PIC (`+60 16-666 5073`) jika perlukan bantuan.

---

### 5.3 Seni Bina Backend, Data & Keselamatan (Cloudflare Worker + D1 + Google Sheet + GAS)

#### Skema Google Sheet (`key | value | penerangan`)
Templat CSV (`google-sheet-template.csv`) akan disediakan dalam repo (mengikut pola `muzakki.my`):

| `key` | Nilai Lalai Sandaran | Peranan |
| :--- | :--- | :--- |
| `base_collected_rm` | `4016613.76` | Jumlah rasmi terkumpul keseluruhan (termasuk Bank Islam manual, QR & Billplz terdahulu) sehingga `base_cutoff_iso` |
| `base_cutoff_iso` | `2026-12-22T00:00:00+08:00` | Tarikh/masa mula kiraan D1 — hanya transaksi D1 dengan `paid_at >= base_cutoff_iso` ditambah kepada `base_collected_rm` |
| `target_rm` | `7250000` | Sasaran keseluruhan kempen (RM) |
| `physical_progress_pct` | `85` | Peratusan kemajuan binaan fizikal tapak |
| `lot_price_rm` | `200` | Harga rujukan 1 Lot Wakaf (RM) |
| `fpx_tip_rm` | `1.50` | Amaun opsyenal tanggung caj FPX (RM) |
| `urgency_text` | `85% sudah siap — sokongan anda bantu pembinaan terus berjalan lancar` | Teks *urgency pill* pada kad progress |
| `banner_active` | `false` | Kawalan bar pengumuman atas (`true`/`false`) |
| `banner_text` | *(kosong)* | Teks bar pengumuman atas |
| `last_updated_label` | `Disember 2026` | Label tarikh penyelarasan akaun |

> **Formula Jumlah Terkumpul Live:**  
> `display_collected_sen = round(base_collected_rm * 100) + SUM(donation_sen FROM donations WHERE status = 'paid' AND paid_at >= base_cutoff_iso)`  
> *(Nota: `donation_sen` ialah nilai infaq teras tanpa `fee_tip_sen`, supaya jumlah dana terkumpul mencerminkan sumbangan bersih ke tabung pembangunan. Apabila bendahari menyelaraskan akaun bank bulanan, bendahari cuma kemas kini `base_collected_rm` dan anjakkan `base_cutoff_iso` ke tarikh penyelarasan tersebut — sifar pengiraan berganda!)*

#### Skema Pangkalan Data Cloudflare D1 (`migrations/0001_init.sql`)
```sql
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
```

#### Kontrak 4 Endpoint Worker (`src/worker.ts`, `run_worker_first: ["/api/*"]`)

1. **`GET /api/stats`**
   - Membaca konfigurasi Google Sheet (*edge cache* 30 minit, sandaran automatik ke `src/lib/config.ts` jika Google Sheet gagal) dan menjalankan 2 query ringan ke D1:
     - `SUM(donation_sen)` & `COUNT(*)` di mana `status = 'paid' AND paid_at >= base_cutoff_iso`.
     - 20 baris terkini (`display_name`, `donation_sen`, `paid_at`) di mana `status = 'paid'` disusun `paid_at DESC`.
   - **Privasi ketat:** Hanya memulangkan `display_name`, `donation_sen`, dan `paid_at` — **tidak pernah** memulangkan `donor_name`, `donor_email`, `donor_phone`, `niat_name`, atau `billplz_bill_id`.
   - *Edge cache:* `Cache-Control: public, s-maxage=60, stale-while-revalidate=120`.

2. **`POST /api/donate`**
   - Terima JSON `{ donation_rm, cover_fpx_fee, donor_name, donor_email, donor_phone, is_anonymous, niat_type, niat_name }`.
   - Sahkan input di pelayan: `donation_rm` nombor sah antara `10` hingga `30000`; `donor_name` (2–100 aksara); sekurang-kurangnya satu antara `donor_email` sah atau `donor_phone` Malaysia sah; `niat_name` dipangkas maks 120 aksara; jana `display_name` (`"Hamba Allah"` jika `is_anonymous`, selain itu nama pertama + huruf awal perkataan kedua).
   - Kira `donation_sen`, `fee_tip_sen` (`150` jika `cover_fpx_fee === true`, selain itu `0`), dan `total_sen = donation_sen + fee_tip_sen`.
   - Panggil **Billplz API v3** (`POST https://www.billplz.com/api/v3/bills` atau `https://www.billplz-sandbox.com/api/v3/bills` bergantung pada `BILLPLZ_ENV`) dengan Basic Auth `BILLPLZ_API_KEY`:
     - `collection_id`: `BILLPLZ_COLLECTION_ID`
     - `amount`: `total_sen`
     - `name`, `email` / `mobile`
     - `description`: `"Infaq Pembinaan SRAI Kulim"` (atau ringkasan lot jika sepadan, maks 200 aksara)
     - `callback_url`: `https://<host>/api/billplz/callback`
     - `redirect_url`: `https://<host>/terima-kasih`
     - `reference_1_label`: `"Niat"` / `reference_1`: `"Wakaf Ibu Bapa/Arwah"` atau `"Infaq Pembinaan"` (tanpa dedah PII sensitif berlebihan).
   - Masukkan rekod `pending` ke dalam D1 dengan `billplz_bill_id`.
   - Pulangkan `{ checkout_url }` untuk browser *redirect* terus ke halaman pembayaran FPX Billplz.

3. **`POST /api/billplz/callback`**
   - Terima `application/x-www-form-urlencoded` daripada pelayan Billplz.
   - **Sahkan `x_signature` (HMAC-SHA256)** menggunakan `BILLPLZ_X_SIGNATURE_KEY` dan perbandingan masa malar (*constant-time compare*). Tolak dengan `403` jika tidak sah.
   - Kemas kini D1 secara **idempotent**:
     - Jika `paid === 'true'`, jalankan `UPDATE donations SET status = 'paid', paid_at = ? WHERE billplz_bill_id = ? AND status != 'paid'`.
     - Hanya jika `meta.changes === 1` (pertama kali bertukar kepada `paid`), barulah jadualkan **Auto-Log ke Google Apps Script** melalui `ctx.waitUntil(...)` (jika `GAS_LOG_WEBHOOK_URL` ditetapkan) — memastikan baris Google Sheet juga **tidak pernah digandakan**.
   - Jika `paid !== 'true'`, tandakan `status = 'failed'` (hanya jika belum `paid`).
   - Sentiasa pulangkan `200 OK` pantas kepada Billplz selepas pengesahan & tulisan D1 selesai.

4. **`GET /api/receipt`**
   - Menerima parameter redirect Billplz: `id`, `paid`, `paid_at`, `x_signature` (dari `billplz[id]`, `billplz[paid]`, `billplz[paid_at]`, `billplz[x_signature]`).
   - **Sahkan `x_signature` redirect** (`billplzid{id}|billplzpaid_at{paid_at}|billplzpaid{paid}`) dengan `BILLPLZ_X_SIGNATURE_KEY`. Tolak `403` jika tidak sah — menghalang orang luar daripada meneka `bill_id` untuk melihat resit orang lain.
   - Semak rekod dalam D1 berdasarkan `billplz_bill_id`.
   - **Pengendalian *race condition* (webhook lambat 1–2 saat):** Jika parameter redirect bertandatangan mengesahkan `paid === 'true'` tetapi rekod D1 masih `pending`, Worker menyemak terus `GET /api/v3/bills/{id}` ke Billplz API sebagai pengesahan muktamad, mengemas kini D1 secara *idempotent* (`WHERE status != 'paid'`), dan mencetuskan Auto-Log GAS melalui `ctx.waitUntil(...)` jika `changes === 1`.
   - Pulangkan JSON resit untuk paparan `/terima-kasih` (`bill_id`, `status`, `donation_sen`, `fee_tip_sen`, `total_sen`, `donor_name`, `niat_type`, `niat_name`, `paid_at`).

#### Auto-Log Google Apps Script (Opsyenal & Fail-Safe)
- Satu fail siap guna `apps-script/donation-logger.gs` disertakan dalam repositori bersama panduan pemasangan 3 minit.
- Worker hanya menghantar `POST` (JSON + `secret` sepadan dengan `GAS_LOG_SECRET`, *timeout* 5 saat) melalui `ctx.waitUntil(...)` apabila `GAS_LOG_WEBHOOK_URL` wujud.
- Jika `GAS_LOG_WEBHOOK_URL` kosong atau GAS gagal/lambat, ralat hanya direkod ke Cloudflare Worker Logs (`observability`) tanpa menjejaskan respon Billplz atau penderma.

#### Pemboleh Ubah & Rahsia Cloudflare (`wrangler.jsonc` / Secrets)
- **Vars (bukan rahsia):** `BILLPLZ_ENV` (`sandbox` semasa ujian, `production` semasa live), `GOOGLE_ADS_ID` (`AW-17929551951`), `GOOGLE_ADS_CONVERSION_LABEL` *(opsyenal — hanya *fire* conversion khusus jika label diisi; tag asas `AW-17929551951` tetap aktif)*.
- **Secrets (disulitkan):** `BILLPLZ_API_KEY`, `BILLPLZ_COLLECTION_ID`, `BILLPLZ_X_SIGNATURE_KEY`, `GOOGLE_SHEET_CSV_URL`, dan *(opsyenal)* `GAS_LOG_WEBHOOK_URL`, `GAS_LOG_SECRET`.

---

## 6. Rollout & Cutover Strategy

1. **Fasa 1 — Ujian Sandbox (`infaq.danasrai.com` / `workers.dev`):**
   - Uji keseluruhan aliran borang → Billplz Sandbox → callback X-Signature → D1 → `/terima-kasih` → `/pembayaran-gagal` → Auto-Log GAS.
2. **Fasa 2 — Pelancaran Live di `https://infaq.danasrai.com`:**
   - Tukar `BILLPLZ_ENV=production` dan masukkan Secret pengeluaran Billplz.
   - Lakukan ujian derma sebenar RM10 untuk mengesahkan resit, penambahan angka live, suapan *Penderma Terkini*, dan baris Google Sheet.
   - WordPress di `danasrai.com` kekal berjalan tanpa sebarang risiko.
3. **Fasa 3 — Penamatan WordPress (bila pihak SRAI sedia):**
   - Tambah `danasrai.com` dan `www.danasrai.com` ke `wrangler.jsonc` (atau tetapkan Cloudflare Redirect Rule `danasrai.com/*` → `https://infaq.danasrai.com`), kekalkan `infaq.danasrai.com` aktif selama-lamanya supaya pautan iklan dan WhatsApp lama tidak pernah putus, kemudian tamatkan langganan hosting WordPress.

---

## 7. What's Left to the Builder

Perkara berikut diserahkan kepada pembina (*builder*) semasa fasa perancangan dan pelaksanaan tanpa perlu kembali bertanya:
- Perincian struktur komponen Astro, utiliti Tailwind CSS, animasi mikro, dan *responsive breakpoints*.
- Pengoptimuman dan penukaran imej sedia ada daripada `danasrai.com` (WebP/JPEG mampat + imej `og-image.jpg` 1200×630 baharu untuk pratonton WhatsApp/FB).
- Reka bentuk ujian unit & integrasi (`node:test`) yang meliputi pengesahan input, pengiraan formula jumlah terkumpul (`base + D1 delta`), pengesahan Billplz `x_signature` (callback & redirect), *idempotency*, privasi `display_name`, dan anti-SSRF.
- Pengurusan *rate-limiting* ringan atau honeypot anti-spam pada `POST /api/donate` supaya tidak mengganggu penderma sebenar.
- Konfigurasi persekitaran pembangunan tempatan (`wrangler dev` dengan D1 tempatan) dan dokumentasi `README.md` / `SECURITY.md` sepadan dengan standard `muzakki.my`.
