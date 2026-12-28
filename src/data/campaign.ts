export interface GivingLevel {
  amountRm: number;
  title: string;
  subtitle: string;
  impact: string;
  featured?: boolean;
  badge?: string;
}

export interface TimelineItem {
  date: string;
  title: string;
  description: string;
  image?: string;
}

export interface GalleryPhoto {
  src: string;
  alt: string;
  caption: string;
  dateLabel: string;
}

export interface PicContact {
  name: string;
  role: string;
  photo: string;
  whatsappUrl: string;
  phoneDisplay: string;
  facebookUrl: string;
}

export interface HadisItem {
  narrator: string;
  text: string;
  source: string;
  status: string;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface DevelopmentPhase {
  id: string;
  phaseLabel: string;
  title: string;
  statusBadge: string;
  areaSqm: string;
  costLabel: string;
  highlights: string[];
}

export interface FloorSpec {
  levelLabel: string;
  classCount: number;
  facilities: string[];
}

export interface ConsultantItem {
  role: string;
  firmName: string;
  principalName: string;
  location: string;
  appointedDate: string;
  feeNote: string;
  proBono?: boolean;
}

export const INSTITUTION = {
  brandName: 'Dana SRAI Kulim',
  schoolFullName: 'Sekolah Rendah Islam Al-Islah (SRAI), Kulim',
  tagline: 'Bina Sekolah, Bina Generasi',
  subTagline: 'Infaq Anda, Progres Kami',
  jheaikReg: '04/2017',
  jheaikApprovalDate: '15 Februari 2017',
  jheaikNote:
    'Sekolah rendah agama rangkaian IKRAM Musleh yang berdaftar dengan Jabatan Hal Ehwal Agama Islam Negeri Kedah (JHEAIK / JAIK) di bawah Seksyen 13 Enakmen Pengawalan Sekolah-Sekolah Agama Islam 1988.',
  foundedYear: 2016,
  foundedDisplay: 'Beroperasi Sejak 2016 (Ditubuhkan Dis 2015)',
  vision: 'Pendidikan Holistik, Insan Rabbani, Negara Rahmah',
  mission:
    'Warga SRAI mestilah melestarikan sistem pendidikan yang berteraskan nilai Islam untuk membina generasi bertaqwa bagi memenuhi aspirasi ummah.',
  projectClientName: 'Pertubuhan IKRAM Malaysia Kawasan Kulim',
  bankName: 'Bank Islam Malaysia Berhad',
  bankAccountNumber: '02057010044120',
  bankAccountName: 'Akaun Pembangunan SRAI Kulim',
  duitNowQrImage: '/images/qr-bank-islam-srai.jpg',
  zakatAgentCode: 'ESA000092',
  muzakkiUrl: 'https://muzakki.my',
  jomZakatUrl: 'https://jom.zakatkedah.com.my?QRH=RVNBMDAwMDkyfDExMDA=',
  schoolWebsiteUrl: 'https://sraikulim.edu.my/',
  fbProjectUrl: 'https://www.facebook.com/projeksraikulim/',
  fbSchoolUrl: 'https://www.facebook.com/SRAIKULIM/',
  youtubeUrl: 'https://www.youtube.com/channel/UCx-mPwgncB4HPUt7IRrDkWA',
  streetAddress: 'No. 131-132, Jalan Putra 8, Pusat Perniagaan Putra, Kelang Lama',
  address: 'No. 131-132, Jalan Putra 8, Pusat Perniagaan Putra, Kelang Lama, 09000 Kulim, Kedah',
  officePhoneDisplay: '04-490 0573',
  schoolEmail: 'sraikulim@gmail.com',
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=Sekolah+Rendah+Islam+Al-Islah+131-132+Jalan+Putra+8+Kelang+Lama+09000+Kulim+Kedah',
  siteAddress:
    'Lot PT 5370, Kampung Batu 4, Jalan Serdang, Mukim Sungai Ular, 09000 Kulim, Kedah',
  siteMapsUrl:
    'https://www.google.com/maps/search/?api=1&query=Kampung+Batu+4+Jalan+Serdang+Sungai+Ular+09000+Kulim+Kedah',
  phoneDisplay: '+60 16-666 5073',
  whatsappMainUrl: 'https://wa.me/60166665073',
  googleAdsId: 'AW-17929551951',
} as const;

export const LAND_FACTS = {
  titleNo: 'H.S.(M) 16643',
  lotNo: 'PT 5370 (Asal Lot 480)',
  mukimBandar: 'Seksyen 41, Bandar Kulim (Tempat: Sungai Ular)',
  tenure: 'Pegangan Bebas (Freehold)',
  restriction: 'Tiada Sekatan Kepentingan',
  areaAcres: '3.818 ekar',
  areaHectares: '1.545 hektar',
  areaSqm: '15,450.90 m²',
  purchasePriceRm: 1662845.59,
  legalAndStampRm: 165308.93,
  totalAcquisitionRm: 1828154.52,
  spaDateLabel: '3 Julai 2017',
  titleDateLabel: '16 Ogos 2020',
  settledDateLabel: '18 Mac 2021',
} as const;

export const CAPACITY_FACTS = {
  currentStudentsLabel: '336 – 350 murid',
  currentClasses: 12,
  currentTeachers: 30,
  currentShopLots: 6,
  targetStudents: 720,
  targetClasses: 18,
  studentsPerClass: 40,
  targetTeachers: 45,
  phase1FloorAreaSqm: '5,213.50 m²',
  masterplanFloorAreaSqm: '6,966.00 m²',
} as const;

export const DEVELOPMENT_PHASES: DevelopmentPhase[] = [
  {
    id: 'fasa-1',
    phaseLabel: 'Fasa 1 • Fokus Kutipan Semasa',
    title: 'Blok Pentadbiran, Akademik & Kantin (4 Tingkat)',
    statusBadge: 'Sedang Dibina (85% Siap Fizikal)',
    areaSqm: '5,213.50 m² (~56,118 kps)',
    costLabel: 'Sasaran Semasa RM7.25 Juta',
    highlights: [
      '18 bilik darjah (67.50 m² setiap kelas) untuk kapasiti 720 murid (Tahun 1–6, 3 aliran penuh)',
      '3 makmal khas (Makmal Sains, Makmal Komputer & Makmal Reka Bentuk Teknologi / RBT)',
      'Perpustakaan (262.50 m²), Bilik Seminar (187.50 m²) & Dewan Terbuka fleksibel (270.00 m²)',
      'Pejabat Sekolah, Pejabat LPS, Koperasi, Bilik Kaunseling, Bilik Guru (45 kubikal) & Kantin (225.00 m²)',
      'Infrastruktur asas tapak: Pencawang TNB, Loji Rawatan Kumbahan (STP), kolam takungan, jalan masuk 6m & pondok pengawal',
    ],
  },
  {
    id: 'fasa-2',
    phaseLabel: 'Fasa 2 • Pelan Induk Seterusnya',
    title: 'Blok Dewan Serbaguna, Surau & 3 Unit Kedai Pejabat',
    statusBadge: 'Perancangan Selepas Fasa 1',
    areaSqm: '1,751.20 m² (Jumlah GFA Penuh: 6,966.00 m²)',
    costLabel: 'Fasa Pelengkap Pelan Induk',
    highlights: [
      'Blok Dewan Serbaguna (614.50 m²): Ruang dewan utama, pentas, anjung, bilik tetamu, bilik PA & bilik persalinan',
      'Blok Surau (479.50 m²): Sasaran kapasiti ~700 jemaah lengkap dengan ruang limpah, bilik imam & tempat wuduk',
      'Zon Komersil — 3 Unit Kedai Pejabat 2 Tingkat (657.20 m²): Sewaan bagi menjana dana operasi mampan sekolah',
    ],
  },
];

export const FLOOR_BREAKDOWN: FloorSpec[] = [
  {
    levelLabel: 'Aras Bawah',
    classCount: 0,
    facilities: [
      'Pejabat Sekolah (Bilik Guru Besar, 4 Bilik PK, Ruang Kerja, Kaunter Yuran & Bilik Fail)',
      'Pejabat Lembaga Pengurusan Sekolah (LPS), Koperasi (52.50 m²) & Bilik Kaunseling',
      'Makmal Sains (90.00 m²), Bilik Ko-Kurikulum (45.00 m²) & Dewan Terbuka (270.00 m²)',
      'Kantin Sekolah (225.00 m²) serta Tandas Pelajar & Tandas Mesra OKU (L/P)',
    ],
  },
  {
    levelLabel: 'Aras 1',
    classCount: 2,
    facilities: [
      '2 Bilik Darjah (67.50 m² setiap kelas)',
      'Bilik Guru Perempuan (30 kubikal, Bilik Sakit P, Ruang Solat Muslimah & Pantri)',
      'Bilik Guru Lelaki (15 kubikal, Bilik Sakit L & Pantri) serta Bilik Mesyuarat (75.00 m²)',
      'Makmal Komputer (112.50 m²), Makmal RBT (112.50 m²), Bilik BBM & Bilik SPBT/Peperiksaan',
    ],
  },
  {
    levelLabel: 'Aras 2',
    classCount: 8,
    facilities: [
      '8 Bilik Darjah (4 kelas sayap kiri & 4 kelas sayap kanan — 67.50 m² setiap kelas)',
      'Perpustakaan / Pusat Sumber Ilmu (262.50 m²)',
      'Tandas Pelajar & Tandas Guru (Lelaki / Perempuan)',
    ],
  },
  {
    levelLabel: 'Aras 3 (Tingkat 4)',
    classCount: 8,
    facilities: [
      '8 Bilik Darjah (4 kelas sayap kiri & 4 kelas sayap kanan — 67.50 m² setiap kelas)',
      'Bilik Seminar (187.50 m² — kapasiti 50+ peserta)',
      'Tandas Pelajar & Tandas Guru (Lelaki / Perempuan)',
    ],
  },
];

export const PROJECT_CONSULTANTS: ConsultantItem[] = [
  {
    role: 'Pengerusi JK Pembangunan & Pengurus Projek',
    firmName: 'Jawatankuasa Pembangunan SRAI Kulim',
    principalName: 'Ir. Jamaludin bin Abdullah',
    location: 'Kulim, Kedah',
    appointedDate: '17 Jun 2021',
    feeNote: 'Teraju Teknikal & Pengurusan Projek',
  },
  {
    role: 'Arkitek & Arkitek Landskap',
    firmName: 'Azimin Architect',
    principalName: 'Ar. Muhamad Azimin bin Shafie (APAM)',
    location: 'Alor Setar, Kedah',
    appointedDate: '20 Ogos 2021',
    feeNote: 'Kadar Kebajikan Diskaun (1.5%)',
  },
  {
    role: 'Perunding Jurutera Awam & Struktur (C&S)',
    firmName: 'Perunding HB',
    principalName: 'Ir. Baharudin bin Othman (MIEM, P.Eng)',
    location: 'Alor Setar, Kedah',
    appointedDate: '20 Ogos 2021',
    feeNote: 'Wakaf Kepakaran (Pro-Bono / RM0)',
    proBono: true,
  },
  {
    role: 'Perunding Jurutera Mekanikal & Elektrikal (M&E)',
    firmName: 'RHA Consulting Engineers Sdn. Bhd.',
    principalName: 'Ir. Mohd Roesli bin Hassan',
    location: 'Kulim, Kedah',
    appointedDate: '20 Ogos 2021',
    feeNote: 'Kadar Kebajikan Diskaun (0.30%)',
  },
  {
    role: 'Perunding Perancang Bandar (Town Planner)',
    firmName: 'JAA Planning Consult',
    principalName: 'Pn. Jamilah binti Abdul Aziz',
    location: 'Alor Setar, Kedah',
    appointedDate: '20 Ogos 2021',
    feeNote: 'Diskaun 50% Kebenaran Merancang MPKK',
  },
  {
    role: 'Perunding Juruukur Bahan (Quantity Surveyor / QS)',
    firmName: 'NSA Cost Sdn. Bhd.',
    principalName: 'Sr. Nasri Shamsuddin bin Ahmad',
    location: 'Bukit Mertajam, Pulau Pinang',
    appointedDate: '20 Ogos 2021',
    feeNote: 'Kadar Kebajikan Diskaun (0.60%)',
  },
  {
    role: 'Juruukur Tanah Berlesen (Akta 458)',
    firmName: 'Jurukur Hikmah',
    principalName: 'Sr. Hj. Fakhrul Azman bin Ali & En. Shahrull Anuar Arshad',
    location: 'Bukit Mertajam, Pulau Pinang',
    appointedDate: '20 Ogos 2021',
    feeNote: 'Wakaf Kepakaran (Pro-Bono / RM0)',
    proBono: true,
  },
];

export const FOUNDATION_MILESTONES: TimelineItem[] = [
  {
    date: '20 Ogos 2021',
    title: 'Pelantikan Rasmi 6 Firma Perunding Bertauliah',
    description:
      'Pertubuhan IKRAM Malaysia Kawasan Kulim melantik secara rasmi barisan Arkitek, Jurutera C&S, Jurutera M&E, Perancang Bandar, QS dan Juruukur Tanah (termasuk 2 firma berkhidmat secara Pro-Bono).',
  },
  {
    date: '18 Mac 2021',
    title: 'Penyelesaian Penuh 100% Harga Tanah Kekal (RM1.66 Juta)',
    description:
      'Bayaran baki terakhir tanah PT 5370 bersama kos guaman & duti setem (jumlah keseluruhan RM1.83 juta) berjaya dilangsaikan sepenuhnya hasil wakaf masyarakat — tanah dimiliki bebas hutang.',
  },
  {
    date: '7 November 2020',
    title: 'Majlis Pecah Tanah & Pembersihan Awal Tapak SRAI Kulim',
    description:
      'Majlis pecah tanah disempurnakan diikuti kerja pembersihan tapak, pemasangan papan tanda projek, serta kerja ukur sempadan & pelan kontur percuma.',
  },
  {
    date: '16 Ogos 2020',
    title: 'Pengeluaran Geran Pecah Bahagian H.S.(M) 16643 (PT 5370)',
    description:
      'Pejabat Tanah Kulim mendaftarkan hakmilik sementara PT 5370 berkeluasan 1.545 hektar (3.818 ekar) berstatus Pegangan Bebas (Freehold) tanpa sekatan kepentingan.',
  },
  {
    date: '3 Julai 2017',
    title: 'Perjanjian Jual Beli (SPA) Tapak Tanah Kekal 3.818 Ekar',
    description:
      'LPS SRAI Kulim memeterai Perjanjian Jual Beli tapak tanah kekal di Kampung Batu 4, Jalan Serdang, Sungai Ular bagi menggantikan operasi di premis kedai sewa.',
  },
];

export const GIVING_LEVELS: GivingLevel[] = [
  {
    amountRm: 30,
    title: 'Infaq Pembinaan',
    subtitle: 'Batu bata & bahan asas',
    impact: 'Pintu masuk pantas membantu kos harian bahan binaan tapak.',
  },
  {
    amountRm: 50,
    title: '¼ Lot Wakaf',
    subtitle: 'Sokong ruang kelas murid',
    impact: 'Menyumbang kepada kemasan bilik darjah yang lebih selesa.',
  },
  {
    amountRm: 100,
    title: '½ Lot Wakaf',
    subtitle: 'Separuh lot pembinaan',
    impact: 'Mempercepat kerja struktur & kemudahan pembelajaran murid.',
  },
  {
    amountRm: 200,
    title: '1 Lot Wakaf',
    subtitle: 'Kadar rasmi 1 lot pembinaan',
    impact: 'Menaja 1 lot penuh kompleks baharu SRAI Kulim — saham pahala berterusan.',
    featured: true,
    badge: 'Paling Popular',
  },
  {
    amountRm: 600,
    title: '3 Lot Wakaf',
    subtitle: 'Sumbangan keluarga / berkumpulan',
    impact: 'Pilihan ideal untuk wakaf bersama keluarga atau atas nama ibu bapa.',
  },
  {
    amountRm: 1000,
    title: '5 Lot Wakaf Pembinaan',
    subtitle: 'Penaja utama generasi Qurani',
    impact: 'Impak besar mempercepat siapnya kompleks sekolah tetap untuk 720 murid.',
  },
];

export const GALLERY_PHOTOS: GalleryPhoto[] = [
  {
    src: '/images/site-2026-07-16.jpg',
    alt: 'Kemajuan pembinaan bangunan baharu SRAI Kulim Julai 2026',
    caption: 'Struktur kompleks baharu SRAI Kulim terus berdiri megah — kerja pembinaan giat diteruskan.',
    dateLabel: 'Julai 2026',
  },
  {
    src: '/images/site-2026-07-13.jpg',
    alt: 'Kerja kemasan dinding dan struktur tingkat atas SRAI Kulim',
    caption: 'Kerja pembinaan bahagian bangunan akademik dan ruang pembelajaran murid.',
    dateLabel: 'Julai 2026',
  },
  {
    src: '/images/site-2026-07-12.jpg',
    alt: 'Pandangan tapak pembinaan SRAI Kulim Julai 2026',
    caption: 'Kemajuan tapak terkini hasil sumbangan para dermawan dan pewakaf.',
    dateLabel: 'Julai 2026',
  },
  {
    src: '/images/site-2026-02-25.jpg',
    alt: 'Kemajuan binaan tingkat bangunan akademik Februari 2026',
    caption: 'Kerja struktur dan ikat bata tingkat demi tingkat berjalan konsisten.',
    dateLabel: 'Februari 2026',
  },
  {
    src: '/images/site-2026-02-24.jpg',
    alt: 'Tapak binaan kompleks sekolah baharu Februari 2026',
    caption: 'Pemasangan struktur utama dan persiapan ruang laluan murid.',
    dateLabel: 'Februari 2026',
  },
  {
    src: '/images/site-2026-02-08.jpg',
    alt: 'Kerja konkrit dan struktur lantai SRAI Kulim',
    caption: 'Pekerja meneruskan kerja di tapak demi menyiapkan sekolah sebelum sesi baharu.',
    dateLabel: 'Februari 2026',
  },
  {
    src: '/images/site-2026-02-05.jpg',
    alt: 'Pandangan hadapan struktur bangunan pentadbiran dan akademik',
    caption: 'Struktur bangunan pentadbiran dan akademik yang semakin lengkap.',
    dateLabel: 'Februari 2026',
  },
  {
    src: '/images/hero-srai-1.jpg',
    alt: 'Paparan projek pembinaan Sekolah Rendah Islam Al-Islah Kulim',
    caption: 'Visi kompleks sekolah baharu SRAI Kulim yang selesa, selamat dan kondusif.',
    dateLabel: 'Projek SRAI',
  },
];

export const TIMELINE_UPDATES: TimelineItem[] = [
  {
    date: 'Julai 2026',
    title: 'Kerja Struktur & Kemasan Kompleks Semakin Hampir Siap (85%)',
    description:
      'Kerja bangunan akademik dan kemasan dalaman sedang giat dijalankan. Sokongan dana berterusan amat kritikal agar kontraktor dapat mengekalkan momentum tanpa tertangguh.',
    image: '/images/site-2026-07-16.jpg',
  },
  {
    date: 'Februari 2026',
    title: 'Kemajuan Ikat Bata, Struktur Lantai & Ruang Kelas',
    description:
      'Kerja-kerja binaan dinding, lantai dan ruang pembelajaran diteruskan dengan lancar meskipun berdepan cabaran cuaca.',
    image: '/images/site-2026-02-25.jpg',
  },
  {
    date: '7 November 2025',
    title: 'Kerangka Tiang Utama Lantai 4 Siap & Pembinaan Tangga',
    description:
      'Kerangka tiang utama lantai 4 telah siap sepenuhnya, manakala kerja pembinaan tangga untuk setiap lantai sedang berjalan.',
  },
  {
    date: '10 Oktober 2025',
    title: 'Ikat Bata Bangunan Pentadbiran & Mula Lantai 4',
    description:
      'Bata mula diikat pada bangunan pentadbiran seiring permulaan kerja-kerja pembinaan lantai 4 bangunan akademik.',
  },
  {
    date: '12 September 2025',
    title: 'Struktur Lantai 2 Siap & Persiapan Lantai 3',
    description:
      'Struktur lantai 2 mula kelihatan jelas dan persiapan memulakan lantai 3 bangunan akademik dilaksanakan.',
  },
  {
    date: '2 September 2025',
    title: 'Struktur Asas Bangunan Pentadbiran Siap',
    description:
      'Struktur asas bangunan pentadbiran telah siap dibina dan fokus beralih kepada pembinaan blok akademik utama.',
  },
];

export const PICS: PicContact[] = [
  {
    name: 'Hafiz Kassim',
    role: 'PIC Dana SRAI • YDP PIBG',
    photo: '/images/pic-hafiz.jpg',
    whatsappUrl: 'https://wa.me/60195041921',
    phoneDisplay: '+60 19-504 1921',
    facebookUrl: 'https://www.facebook.com/muhammadhafizkassim',
  },
  {
    name: 'Raja Nor Azrin',
    role: 'PIC Dana SRAI • YDP IKRAM Kulim',
    photo: '/images/pic-azrin.jpg',
    whatsappUrl: 'https://wa.me/60107601090',
    phoneDisplay: '+60 10-760 1090',
    facebookUrl: 'https://www.facebook.com/RajaNorAzrinRajaYunus',
  },
  {
    name: 'Saif Khalid',
    role: 'Person in Charge (Dana SRAI)',
    photo: '/images/pic-saif.jpg',
    whatsappUrl: 'https://wa.me/60132002850',
    phoneDisplay: '+60 13-200 2850',
    facebookUrl: 'https://www.facebook.com/saifarrahman.khalid/',
  },
  {
    name: 'Illyas Hakim',
    role: 'Person in Charge (Dana SRAI)',
    photo: '/images/pic-illyas.jpg',
    whatsappUrl: 'https://wa.me/60166665073',
    phoneDisplay: '+60 16-666 5073',
    facebookUrl: 'https://www.facebook.com/ex001slvr',
  },
];

export const HADIS_LIST: HadisItem[] = [
  {
    narrator: 'Daripada Abu Hurairah RA',
    text: 'Tidak akan berkurang harta seseorang dengan sedekah. Tidaklah orang yang memberi maaf kepada orang lain, melainkan Allah akan menambah kemuliaannya. Dan tidaklah orang yang merendahkan diri kerana Allah, melainkan Allah akan mengangkat darjatnya.',
    source: 'HR Muslim No. 4689',
    status: 'Hadis Sahih',
  },
  {
    narrator: 'Daripada Marthad bin ‘Abdillah RA',
    text: 'Sesungguhnya naungan bagi orang beriman pada hari kiamat adalah sedekahnya.',
    source: 'Musnad Imam Ahmad No. 23490',
    status: 'Hadis Sahih',
  },
  {
    narrator: 'Daripada Adi bin Hatim at-To’i RA',
    text: 'Sesiapa di antara kamu yang mampu melindungi dirinya daripada api neraka walaupun dengan separuh biji tamar, maka lakukanlah.',
    source: 'HR Bukhari No. 6195',
    status: 'Hadis Sahih',
  },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Bagaimana untuk pastikan kutipan ini sah dan elak scam?',
    answer:
      'Kutipan atas talian rasmi hanya dilakukan di infaq.danasrai.com / danasrai.com melalui gerbang pembayaran berlesen Billplz. Semasa bayaran FPX, nama "Billplz Sdn Bhd" akan tertera sebagai pemproses transaksi rasmi, dan kesemua dana dikreditkan terus ke Akaun Pembangunan SRAI Kulim (Bank Islam 02057010044120).',
  },
  {
    question: 'Apakah nombor akaun rasmi jika saya mahu pindahkan secara manual atau QR?',
    answer:
      'Anda boleh pindahkan terus ke Bank Islam bernombor 02057010044120 atas nama Akaun Pembangunan SRAI Kulim, atau imbas kod DuitNow QR rasmi yang disediakan di halaman ini.',
  },
  {
    question: 'Adakah tapak tanah kompleks baharu SRAI Kulim sudah dibeli?',
    answer:
      'Ya, alhamdulillah. Tapak tanah kekal seluas 3.818 ekar (1.545 hektar, Hakmilik H.S.(M) 16643, Lot PT 5370) di Kampung Batu 4, Jalan Serdang, Sungai Ular, Kulim berstatus Pegangan Bebas (Freehold) telah selesai dibeli sepenuhnya pada Mac 2021 tanpa hutang. Kesemua kutipan sasaran RM7.25 juta kini ditumpukan sepenuhnya kepada kerja pembinaan fizikal kompleks sekolah.',
  },
  {
    question: 'Bolehkah saya berniat wakaf atas nama ibu bapa atau arwah?',
    answer:
      'Ya, boleh. Dalam borang sumbangan, pilih opsyen "Wakaf atas nama Ibu / Bapa / Arwah" dan masukkan nama mereka. Nama tersebut akan dipaparkan pada resit peribadi anda dan direkodkan secara sulit untuk pihak sekolah (tidak didedahkan di suapan awam).',
  },
  {
    question: 'Bolehkah saya bayar Zakat di sini untuk dapatkan rebat cukai LHDN 100%?',
    answer:
      'SRAI Kulim ialah Wakil Amil Rasmi Lembaga Zakat Negeri Kedah sejak 2017 (Kod Ejen: ESA000092). Untuk mendapatkan resit rasmi LZNK yang sah bagi rebat cukai LHDN 100%, sila gunakan saluran khas Zakat kami di muzakki.my (klik tab "Zakat (Rebat LHDN)" pada kad sumbangan). Bayaran melalui Billplz di halaman ini dikhususkan untuk Infaq & Wakaf Pembinaan sahaja.',
  },
];
