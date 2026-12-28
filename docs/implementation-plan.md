# Penyelarasan Fakta Rasmi & Penambahbaikan UI `danasrai.com` Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Menyelaraskan keseluruhan data institusi, naratif kempen, halaman profil `/projek`, footer, dan metadata JSON-LD di portal `danasrai` supaya 100% tepat dengan fakta rasmi dokumen Google Drive dalam `docs/srai-verified-facts.md`.

**Architecture:** Semua fakta rasmi yang telah disahkan (butiran geran tanah `PT 5370` / `H.S.(M) 16643`, pemisahan skop Fasa 1 `5,213.50 m²` vs Fasa 2, peningkatan kapasiti daripada ~350 kepada 720 murid, Visi & Misi, batu tanda sejarah 2017–2021, serta senarai JK Pembangunan & 6 firma perunding berdaftar) dipusatkan secara bertaip ketat dalam `src/data/campaign.ts`. Komponen Astro statik (`/`, `/projek`, `FooterAndStickyBar.astro`, `Layout.astro`) membaca terus daripada struktur data ini tanpa sebarang inline `style=` atau inline `<script>` bagi mengekalkan pematuhan CSP ketat.

**Tech Stack:** Astro 7 (`output: 'static'`), TypeScript, Tailwind CSS v3 CLI (`npm run build:css`), Node.js Test Runner (`node:test`).

**Spec:** `docs/srai-verified-facts.md` (bersama kekangan seni bina & keselamatan dalam `docs/superpowers/specs/2026-12-22-infaq-danasrai-design.md`)

## Global Constraints

- **CSP Ketat (`public/_headers`):** Dilarang sama sekali menambah atribut `style="..."` atau blok `<script>` inline boleh laku (kecuali `<script type="application/ld+json">` dan `<script src="...">`).
- **Ketetapan Kempen & Saluran Kewangan:** Kekalkan `DEFAULT_CAMPAIGN_CONFIG.target_rm = 7250000` (RM7.25 juta — khusus untuk Fasa 1), `bankAccountNumber = '02057010044120'`, `jheaikReg = '04/2017'`, `lot_price_rm = 200`, dan pemisahan Zakat LZNK (`ESA000092` → `https://muzakki.my`).
- **Privasi Perunding & Individu:** Paparkan nama firma perunding, skop profesional, nama prinsipal bertauliah, bandar/negeri, dan status khidmat (*Wakaf Kepakaran / Pro-Bono* bagi `Perunding HB` dan `Jurukur Hikmah`), tetapi **jangan** paparkan nombor telefon bimbit peribadi atau alamat emel peribadi perunding/penjual tanah di halaman HTML awam.
- **Aliran Binaan CSS:** Sebarang kelas utiliti Tailwind baharu dalam `.astro` mesti dikompilasi melalui `npm run build` (`npm run build:css && astro build`) sebelum menjalankan `npm test`.

## Review Focus

1. **Regresi Atribut `style=` pada Komponen Baharu `/projek`:** Grid susun atur aras atau jadual fasa menggunakan `style="width: ..."` lalu melanggar CSP `style-src 'self'` — diuji oleh `tests/ui-build.test.ts` pada semua fail `dist/**/*.html`.
2. **Kekeliruan Peta Premis Kedai Sewa vs Tapak Pembinaan Kekal:** Pengguna membuka pautan peta di `/projek` dan menyangka bangunan 4 tingkat dibina di lot kedai sewa Jalan Putra 8 — diatasi dengan memisahkan alamat & pautan Google Maps bagi **Tapak Kompleks Kekal (`PT 5370, Kg. Batu 4, Jalan Serdang, Sungai Ular`)** dan **Premis Operasi Semasa (`No. 131–132, Jalan Putra 8, Kelang Lama`)**, serta diuji dalam `tests/facts-alignment.test.ts`.
3. **Salah Faham Skop RM7.25 Juta vs Kos Tanah & Fasa 2:** Penderma korporat keliru sama ada RM7.25 juta termasuk harga tanah atau blok Dewan/Surau berasingan — `/projek` mesti memaparkan dengan eksplisit bahawa tanah `3.818 ekar` (`RM1.83 juta` termasuk guaman) telah selesai dibeli 100% pada Mac 2021, `RM7.25 juta` ialah sasaran Fasa 1 (`5,213.50 m²`, 18 bilik darjah), manakala Dewan (`614.50 m²`), Surau (`479.50 m²`) & 3 Kedai Pejabat (`657.20 m²`) ialah Fasa 2.
4. **Kebocoran Telefon Bimbit / Emel Peribadi Perunding di HTML Awam:** Menyalin mentah data `SENARAI KONSULTAN.xlsx` ke UI akan mendedahkan nombor `012-...` / `@yahoo.com` kepada bot — diuji secara eksplisit dalam `tests/facts-alignment.test.ts` supaya tiada emel peribadi konsultan muncul dalam `dist/projek/index.html`.
5. **Percanggahan Alamat JSON-LD `Layout.astro`:** `Layout.astro` mempunyai string alamat hardcoded `'No. 132, Jalan Putra 8...'` yang boleh ketinggalan apabila `INSTITUTION.address` dikemas kini kepada `'No. 131-132, Jalan Putra 8...'` — `Layout.astro` mesti merujuk `INSTITUTION.streetAddress` dan diuji pada output `dist/index.html`.

---

## Pemetaan Fail

- **Create:** `tests/facts-alignment.test.ts` — Ujian pengesahan fakta rasmi (data `campaign.ts` + output binaan HTML `dist/index.html` & `dist/projek/index.html` + semakan anti-kebocoran PII perunding).
- **Modify:** `src/data/campaign.ts` — Kemas kini `INSTITUTION` dan tambah `LAND_FACTS`, `DEVELOPMENT_PHASES`, `FLOOR_BREAKDOWN`, `PROJECT_CONSULTANTS`, serta `FOUNDATION_MILESTONES`.
- **Modify:** `src/layouts/Layout.astro` — Selaraskan `orgJsonLd.address.streetAddress` dengan `INSTITUTION.streetAddress`.
- **Modify:** `src/components/HeroCampaign.astro` — Kemas kini teks sub-tajuk hero dengan angka kapasiti konkrit (6 lot kedai sewa → kompleks kekal 4 tingkat, 18 bilik darjah, kapasiti 720 murid di atas tanah wakaf 3.818 ekar).
- **Modify:** `src/components/CampaignTabs.astro` — Kemas kini naratif Tab *Kisah* (pencapaian 98% lulus UPSRI, UPKK & SPPIM; status tanah 3.818 ekar selesai dibeli; kapasiti ~350 → 720 murid).
- **Modify:** `src/components/FooterAndStickyBar.astro` — Paparkan kedua-dua Alamat Operasi Semasa (`No. 131-132, Jalan Putra 8...`, Tel Pejabat `04-490 0573`) dan Tapak Projek Kekal (`Lot PT 5370, Kg. Batu 4, Jalan Serdang, Sungai Ular`).
- **Modify:** `src/pages/projek.astro` — Tambah Visi & Misi rasmi, kad spesifikasi Tapak Tanah (`H.S.(M) 16643`, `PT 5370`, `3.818 ekar` Freehold selesai dibeli Mac 2021), jadual/kad perbandingan Fasa 1 (`5,213.50 m²`) vs Fasa 2, pecahan ruang 4 aras, seksyen Tadbir Urus & 7 Perunding Bertauliah, batu tanda sejarah 2017–2021, dan dua pautan Google Maps.

---

### Task 1: Pusat Data Fakta Rasmi dalam `src/data/campaign.ts`

**Files:**
- Create: `tests/facts-alignment.test.ts`
- Modify: `src/data/campaign.ts`

**Interfaces:**
- Produces:
  - `INSTITUTION` (dengan medan baharu: `foundedDisplay: 'Beroperasi Sejak 2016 (Ditubuhkan Dis 2015)'`, `jheaikApprovalDate: '15 Februari 2017'`, `streetAddress: 'No. 131-132, Jalan Putra 8, Pusat Perniagaan Putra, Kelang Lama'`, `address: 'No. 131-132, Jalan Putra 8, Pusat Perniagaan Putra, Kelang Lama, 09000 Kulim, Kedah'`, `officePhoneDisplay: '04-490 0573'`, `schoolEmail: 'sraikulim@gmail.com'`, `vision: string`, `mission: string`, `projectClientName: 'Pertubuhan IKRAM Malaysia Kawasan Kulim'`, `siteAddress: 'Lot PT 5370, Kampung Batu 4, Jalan Serdang, Mukim Sungai Ular, 09000 Kulim, Kedah'`, `siteMapsUrl: string`)
  - `LAND_FACTS`: `{ titleNo: 'H.S.(M) 16643', lotNo: 'PT 5370 (Asal Lot 480)', mukimBandar: 'Seksyen 41, Bandar Kulim (Tempat: Sungai Ular)', tenure: 'Pegangan Bebas (Freehold)', areaAcres: '3.818 ekar', areaHectares: '1.545 hektar', areaSqm: '15,450.90 m²', purchasePriceRm: 1662845.59, legalAndStampRm: 165308.93, totalAcquisitionRm: 1828154.52, settledDateLabel: '18 Mac 2021' }`
  - `CAPACITY_FACTS`: `{ currentStudentsLabel: '336 – 350 murid', currentClasses: 12, currentTeachers: 30, currentShopLots: 6, targetStudents: 720, targetClasses: 18, studentsPerClass: 40, targetTeachers: 45, phase1FloorAreaSqm: '5,213.50 m²', masterplanFloorAreaSqm: '6,966.00 m²' }`
  - `DEVELOPMENT_PHASES: DevelopmentPhase[]` (`id`, `phaseLabel`, `title`, `statusBadge`, `areaSqm`, `costLabel`, `highlights: string[]`)
  - `FLOOR_BREAKDOWN: FloorSpec[]` (`levelLabel`, `classCount`, `facilities: string[]`)
  - `PROJECT_CONSULTANTS: ConsultantItem[]` (`role`, `firmName`, `principalName`, `location`, `appointedDate`, `proBono?: boolean`)
  - `FOUNDATION_MILESTONES: TimelineItem[]` (5 batu tanda sejarah 2017–2021)

- [ ] **Step 1: Tulis ujian gagal dalam `tests/facts-alignment.test.ts` untuk struktur data `campaign.ts`**

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CAPACITY_FACTS,
  DEVELOPMENT_PHASES,
  FLOOR_BREAKDOWN,
  FOUNDATION_MILESTONES,
  INSTITUTION,
  LAND_FACTS,
  PROJECT_CONSULTANTS,
} from '../src/data/campaign.js';

describe('verified SRAI facts data model', () => {
  it('exposes verified institutional registration, vision, mission, and dual addresses', () => {
    assert.equal(INSTITUTION.jheaikReg, '04/2017');
    assert.equal(INSTITUTION.jheaikApprovalDate, '15 Februari 2017');
    assert.match(INSTITUTION.address, /No\. 131-132, Jalan Putra 8/);
    assert.match(INSTITUTION.siteAddress, /PT 5370/);
    assert.equal(INSTITUTION.vision, 'Pendidikan Holistik, Insan Rabbani, Negara Rahmah');
    assert.ok(INSTITUTION.mission.includes('generasi bertaqwa'));
  });

  it('matches official land title HSM 16643 / PT 5370 and SPA figures', () => {
    assert.equal(LAND_FACTS.titleNo, 'H.S.(M) 16643');
    assert.equal(LAND_FACTS.areaAcres, '3.818 ekar');
    assert.equal(LAND_FACTS.purchasePriceRm, 1662845.59);
    assert.equal(LAND_FACTS.totalAcquisitionRm, 1828154.52);
    assert.equal(LAND_FACTS.settledDateLabel, '18 Mac 2021');
  });

  it('defines 18 classrooms (0 + 2 + 8 + 8) for 720 students across 4 floors in Phase 1', () => {
    assert.equal(CAPACITY_FACTS.targetStudents, 720);
    assert.equal(CAPACITY_FACTS.targetClasses, 18);
    assert.equal(CAPACITY_FACTS.targetTeachers, 45);
    assert.equal(FLOOR_BREAKDOWN.length, 4);
    const totalClasses = FLOOR_BREAKDOWN.reduce((sum, f) => sum + f.classCount, 0);
    assert.equal(totalClasses, 18);
    assert.equal(DEVELOPMENT_PHASES.length, 2);
  });

  it('lists all 7 appointed project leadership & consultant roles without exposing personal emails or mobile numbers', () => {
    assert.equal(PROJECT_CONSULTANTS.length, 7);
    const proBonoFirms = PROJECT_CONSULTANTS.filter((c) => c.proBono).map((c) => c.firmName);
    assert.deepEqual(proBonoFirms, ['Perunding HB', 'Jurukur Hikmah']);
    const serialized = JSON.stringify(PROJECT_CONSULTANTS);
    assert.equal(/@/.test(serialized), false, 'Must not expose consultant personal emails');
    assert.equal(/01\d[- ]?\d{7,8}/.test(serialized), false, 'Must not expose consultant personal mobile numbers');
    assert.equal(FOUNDATION_MILESTONES.length, 5);
  });
});
```

- [ ] **Step 2: Jalankan ujian untuk mengesahkan ia gagal**

Run: `npx tsx --test tests/facts-alignment.test.ts`
Expected: FAIL (`SyntaxError: The requested module '../src/data/campaign.js' does not provide an export named 'LAND_FACTS'`)

- [ ] **Step 3: Implementasikan eksport fakta rasmi bertaip dalam `src/data/campaign.ts`**

Masukkan semua nilai tepat daripada `docs/srai-verified-facts.md` Seksyen 1–7:
- Kemas kini `INSTITUTION` (kekalkan semua kunci sedia ada supaya tiada komponen sedia ada pecah, kemas kini `address` kepada `'No. 131-132, Jalan Putra 8, Pusat Perniagaan Putra, Kelang Lama, 09000 Kulim, Kedah'`, dan tambah kunci baharu).
- Kemas kini `PICS` `role` untuk `Hafiz Kassim` (`'PIC Dana SRAI • YDP PIBG'`) dan `Raja Nor Azrin` (`'PIC Dana SRAI • YDP IKRAM Kulim'`).
- Tambah `LAND_FACTS`, `CAPACITY_FACTS`, `DEVELOPMENT_PHASES` (Fasa 1: `5,213.50 m²` / Sasaran Semasa RM7.25 juta; Fasa 2: Dewan `614.50 m²`, Surau `479.50 m²`, 3 Kedai Pejabat 2 Tingkat `657.20 m²`), `FLOOR_BREAKDOWN` (Aras Bawah: 0 kelas, Aras 1: 2 kelas, Aras 2: 8 kelas, Aras 3: 8 kelas), `PROJECT_CONSULTANTS` (7 lantikan rasmi Jun & Ogos 2021), dan `FOUNDATION_MILESTONES` (3 Julai 2017 SPA, 16 Ogos 2020 Geran `H.S.(M) 16643`, 7 Nov 2020 Majlis Pecah Tanah, 18 Mac 2021 Selesai Bayaran Tanah RM1.66j, 20 Ogos 2021 Pelantikan 6 Firma Perunding).

- [ ] **Step 4: Jalankan ujian untuk mengesahkan ia lulus**

Run: `npx tsx --test tests/facts-alignment.test.ts`
Expected: PASS (4 ujian lulus)

- [ ] **Step 5: Commit perubahan Task 1**

```bash
git add src/data/campaign.ts tests/facts-alignment.test.ts
git commit -m "feat(data): add verified SRAI land, capacity, phases, and consultant facts"
```

---

### Task 2: Penyelarasan Fakta pada Halaman Utama (`/`), `Footer`, dan `Layout.astro`

**Files:**
- Modify: `src/layouts/Layout.astro`
- Modify: `src/components/HeroCampaign.astro`
- Modify: `src/components/CampaignTabs.astro`
- Modify: `src/components/FooterAndStickyBar.astro`
- Test: `tests/facts-alignment.test.ts`

**Interfaces:**
- Consumes: `INSTITUTION`, `LAND_FACTS`, `CAPACITY_FACTS` dari `src/data/campaign.ts`.

- [ ] **Step 1: Tambah ujian pengesahan HTML halaman utama & JSON-LD dalam `tests/facts-alignment.test.ts`**

Tambahkan blok `describe('built HTML fact alignment on /', ...)` dalam `tests/facts-alignment.test.ts` yang membaca `dist/index.html` dan mengesahkan:
- `dist/index.html` mengandungi `'No. 131-132, Jalan Putra 8'` (dalam JSON-LD dan Footer) dan **tidak** lagi mengandungi `'No. 132, Jalan Putra 8'`.
- `dist/index.html` mengandungi `'PT 5370'`, `'3.818 ekar'`, `'720 murid'`, `'18 bilik darjah'`, dan `'UPSRI'`.

- [ ] **Step 2: Bina dan jalankan ujian untuk mengesahkan ujian baharu gagal**

Run: `npm run build && npm test`
Expected: FAIL pada `built HTML fact alignment on /` (`dist/index.html` masih mengandungi `No. 132, Jalan Putra 8` dan belum mempunyai `PT 5370` / `720 murid` / `UPSRI`).

- [ ] **Step 3: Kemas kini `Layout.astro`, `HeroCampaign.astro`, `CampaignTabs.astro`, dan `FooterAndStickyBar.astro`**

1. `src/layouts/Layout.astro`: Tukar `streetAddress` hardcoded kepada `INSTITUTION.streetAddress`.
2. `src/components/HeroCampaign.astro`: Kemas kini perenggan pendahuluan hero supaya menyatakan perpindahan daripada **6 lot kedai sewa (~350 murid, 12 kelas)** ke **kompleks kekal 4 tingkat (`5,213.50 m²`, 18 bilik darjah untuk kapasiti 720 murid)** di atas **tanah wakaf 3.818 ekar (`PT 5370`, Sungai Ular)**.
3. `src/components/CampaignTabs.astro` (Tab *Kisah*):
   - Nyatakan penubuhan Disember 2015 & mula operasi Januari 2016 di 6 lot kedai sewa 2 tingkat (`No. 131-132, Jalan Putra 8`).
   - Kemas kini rekod pencapaian peperiksaan kepada **UPSRI (98% lulus kohort sulung 2020), UPKK dan SPPIM**.
   - Nyatakan bahawa **tapak tanah kekal 3.818 ekar telah selesai dibeli sepenuhnya pada Mac 2021**, dan sasaran **RM7.25 juta** kini tertumpu sepenuhnya untuk menyiapkan **Fasa 1 (Blok Utama 4 Tingkat — 85% siap fizikal)**.
4. `src/components/FooterAndStickyBar.astro`: Paparkan `Premis Semasa: {INSTITUTION.address}` (beserta Tel Pejabat `{INSTITUTION.officePhoneDisplay}`) dan `Tapak Kompleks Baharu: {INSTITUTION.siteAddress}`.

- [ ] **Step 4: Bina semula dan sahkan semua ujian lulus (termasuk CSP)**

Run: `npm run build && npm run check && npm test`
Expected: PASS (semua suit ujian termasuk `ui-build.test.ts` dan `facts-alignment.test.ts` lulus)

- [ ] **Step 5: Commit perubahan Task 2**

```bash
git add src/layouts/Layout.astro src/components/HeroCampaign.astro src/components/CampaignTabs.astro src/components/FooterAndStickyBar.astro tests/facts-alignment.test.ts
git commit -m "fix(ui): align homepage, footer, and JSON-LD with verified SRAI facts"
```

---

### Task 3: Naik Taraf Halaman `/projek` dengan Fakta Tanah, Fasa, Susun Atur 4 Aras & Pasukan Perunding

**Files:**
- Modify: `src/pages/projek.astro`
- Modify: `tests/facts-alignment.test.ts`

**Interfaces:**
- Consumes: `INSTITUTION`, `LAND_FACTS`, `CAPACITY_FACTS`, `DEVELOPMENT_PHASES`, `FLOOR_BREAKDOWN`, `PROJECT_CONSULTANTS`, `FOUNDATION_MILESTONES`, `TIMELINE_UPDATES`, `GALLERY_PHOTOS`, `PICS` dari `src/data/campaign.ts`.

- [ ] **Step 1: Tambah ujian pengesahan HTML `/projek` dalam `tests/facts-alignment.test.ts`**

Tambahkan blok `describe('built HTML fact alignment on /projek', ...)` dalam `tests/facts-alignment.test.ts` yang membaca `dist/projek/index.html` dan mengesahkan:
- Memaparkan Visi (`'Pendidikan Holistik, Insan Rabbani, Negara Rahmah'`), kelulusan `'15 Februari 2017'`, dan `'98% lulus'` (`UPSRI`).
- Memaparkan bukti pemilikan tanah: `'H.S.(M) 16643'`, `'PT 5370'`, `'3.818 ekar'`, `'1.545 hektar'`, `'Pegangan Bebas'`, dan `'18 Mac 2021'`.
- Memaparkan spesifikasi Fasa 1 vs Fasa 2: `'5,213.50 m²'`, `'18 bilik darjah'`, `'720 murid'`, `'45 guru'`, `'614.50 m²'` (Dewan), `'479.50 m²'` (Surau), dan `'657.20 m²'` (3 Unit Kedai Pejabat).
- Memaparkan kesemua 7 nama kepemimpinan teknikal & firma perunding (`'Ir. Jamaludin bin Abdullah'`, `'Azimin Architect'`, `'Perunding HB'`, `'RHA Consulting Engineers Sdn. Bhd.'`, `'JAA Planning Consult'`, `'NSA Cost Sdn. Bhd.'`, `'Jurukur Hikmah'`) beserta penanda `'Pro-Bono'`, serta memastikan **tiada** rentetan `@yahoo.com` atau `@hotmail.com` bocor di `dist/projek/index.html`.

- [ ] **Step 2: Bina dan jalankan ujian untuk mengesahkan ia gagal**

Run: `npm run build && npm test`
Expected: FAIL pada `built HTML fact alignment on /projek`.

- [ ] **Step 3: Kemas kini `src/pages/projek.astro` menggunakan komponen HTML/Tailwind patuh CSP**

Kemas kini `src/pages/projek.astro` (sifar `style=`, sifar `<script>` inline):
1. **Hero `/projek`:** Kemas kini lencana tahun kepada `{INSTITUTION.foundedDisplay}` dan tambah lencana `'Tanah Kekal 3.818 Ekar (Freehold)'`.
2. **Seksyen Sejarah, Visi & Misi + Kad Ketelusan:**
   - Kemas kini teks sejarah (ditubuhkan Disember 2015, mula beroperasi Januari 2016 dengan 58–62 murid Tahun 1 → kini ~336–350 murid dalam 12 kelas di 6 lot kedai sewa `No. 131-132, Jalan Putra 8`; pendaftaran `JAIK 04/2017` pada `15 Februari 2017`; pencapaian **98% lulus UPSRI sulung 2020**, UPKK & SPPIM).
   - Tambahkan kotak **Visi & Misi Rasmi SRAI Kulim**.
3. **Seksyen Baharu — Spesifikasi Tapak Tanah, Kapasiti & Fasa Pelan Induk:**
   - **Kad Status Tanah Kekal (Selesai 100%):** Memaparkan `LAND_FACTS` (`H.S.(M) 16643`, `PT 5370`, `Seksyen 41, Bandar Kulim / Sungai Ular`, `3.818 ekar / 1.545 hektar / 15,450.90 m²`, *Pegangan Bebas / Freehold*, selesai dibeli pada `18 Mac 2021` dengan kos perolehan `RM1.83 juta` termasuk guaman & duti setem — bebas hutang, pemilik berdaftar projek: `Pertubuhan IKRAM Malaysia Kawasan Kulim`).
   - **Grid Lonjakan Kapasiti:** `~350 → 720 Murid` (`18 Bilik Darjah × 40 murid`), `30 → 45 Guru`, `5,213.50 m²` Luas Lantai Fasa 1, `3 Makmal Khas + Perpustakaan + Bilik Seminar`.
   - **Pemisahan Fasa 1 (Sasaran Semasa RM7.25 Juta — 85% Siap) vs Fasa 2 (Pelan Induk Seterusnya):** Paparkan kedua-dua kad `DEVELOPMENT_PHASES` supaya skop kewangan RM7.25 juta jelas 100%.
   - **Susun Atur Ruang Mengikut 4 Aras:** Grid 4 kad (`FLOOR_BREAKDOWN`: Aras Bawah, Aras 1, Aras 2, Aras 3).
4. **Seksyen Baharu — Tadbir Urus Teknikal & Pasukan Perunding Berdaftar:**
   - Paparkan grid `PROJECT_CONSULTANTS` (Pengerusi JK Pembangunan `Ir. Jamaludin bin Abdullah` + 6 firma perunding profesional yang dilantik rasmi pada Ogos 2021) lengkap dengan lencana **Wakaf Kepakaran (Pro-Bono)** pada `Perunding HB` dan `Jurukur Hikmah`, serta nota ketelusan bahawa penjimatan yuran profesional membolehkan dana tertumpu terus kepada kos pembinaan fizikal.
5. **Garis Masa Pembinaan (2025–2026) & Batu Tanda Asas Projek (2017–2021):**
   - Kekalkan `TIMELINE_UPDATES` (2025–2026) dan tambahkan sub-seksyen kompak `Sejarah Perolehan Tanah & Perancangan Awal (2017 – 2021)` daripada `FOUNDATION_MILESTONES`.
6. **Seksyen 4 PIC & Dua Pautan Lokasi Google Maps:**
   - Sediakan dua pautan peta yang jelas: `Lokasi Tapak Kompleks Baharu (PT 5370, Sungai Ular) ↗` (`INSTITUTION.siteMapsUrl`) dan `Lokasi Premis Operasi Semasa (Jalan Putra 8) ↗` (`INSTITUTION.mapsUrl`).

- [ ] **Step 4: Jalankan binaan penuh, semakan jenis TypeScript/Astro, dan kesemua suit ujian**

Run: `npm run build && npm run check && npm test`
Expected: PASS (`0 errors`, `0 warnings`, kesemua suit ujian dalam `tests/` lulus termasuk semakan CSP `ui-build.test.ts`).

- [ ] **Step 5: Commit perubahan Task 3**

```bash
git add src/pages/projek.astro tests/facts-alignment.test.ts
git commit -m "feat(projek): add verified land specs, phase breakdown, floor layout, and consultants"
```
