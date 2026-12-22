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

export const INSTITUTION = {
  brandName: 'Dana SRAI Kulim',
  schoolFullName: 'Sekolah Rendah Islam Al-Islah (SRAI), Kulim',
  tagline: 'Bina Sekolah, Bina Generasi',
  subTagline: 'Infaq Anda, Progres Kami',
  jheaikReg: '04/2017',
  jheaikNote:
    'Sekolah rendah agama rangkaian Musleh yang berdaftar dengan Jabatan Hal Ehwal Agama Islam Negeri Kedah (JHEAIK) di bawah Seksyen 13 Enakmen Pengawalan Sekolah-Sekolah Agama Islam 1988.',
  foundedYear: 2016,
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
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=Sekolah+Rendah+Islam+Al-Islah+132+Jalan+Putra+8+Kelang+Lama+09000+Kulim+Kedah',
  address: 'No. 132, Jalan Putra 8, Pusat Perniagaan Putra, Kelang Lama, 09000 Kulim, Kedah',
  phoneDisplay: '+60 16-666 5073',
  whatsappMainUrl: 'https://wa.me/60166665073',
  googleAdsId: 'AW-17929551951',
} as const;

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
    impact: 'Impak besar mempercepat siapnya kompleks sekolah tetap untuk ratusan murid.',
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
    role: 'Person in Charge (Dana SRAI)',
    photo: '/images/pic-hafiz.jpg',
    whatsappUrl: 'https://wa.me/60195041921',
    phoneDisplay: '+60 19-504 1921',
    facebookUrl: 'https://www.facebook.com/muhammadhafizkassim',
  },
  {
    name: 'Raja Nor Azrin',
    role: 'Person in Charge (Dana SRAI)',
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
    question: 'Bolehkah saya berniat wakaf atas nama ibu bapa atau arwah?',
    answer:
      'Ya, boleh. Dalam borang sumbangan, pilih opsyen "Wakaf atas nama Ibu / Bapa / Arwah" dan masukkan nama mereka. Nama tersebut akan dipaparkan pada resit peribadi anda dan direkodkan secara sulit untuk pihak sekolah (tidak didedahkan di suapan awam).',
  },
  {
    question: 'Bolehkah saya bayar Zakat di sini untuk dapatkan rebat cukai LHDN 100%?',
    answer:
      'SRAI Kulim ialah Wakil Amil Rasmi Lembaga Zakat Negeri Kedah (Kod Ejen: ESA000092). Untuk mendapatkan resit rasmi LZNK yang sah bagi rebat cukai LHDN 100%, sila gunakan saluran khas Zakat kami di muzakki.my (klik tab "Zakat LHDN 100%" pada kad sumbangan). Bayaran melalui Billplz di halaman ini dikhususkan untuk Infaq & Wakaf Pembinaan sahaja.',
  },
];
