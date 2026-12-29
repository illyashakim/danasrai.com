import type { TrackingPublicConfig } from '../lib/marketing.ts';
import {
  appendNeutralFormRef,
  getActiveAttribution,
  initTrackingFromApi,
  trackSraiEvent,
} from './srai-tracker.ts';

interface PublicSupporter {
  display_name: string;
  donation_sen: number;
  paid_at: string;
}

interface StatsResponse {
  collected_rm: number;
  target_rm: number;
  progress_pct: number;
  remaining_rm: number;
  physical_progress_pct: number;
  billplz_donor_count: number;
  lot_price_rm: number;
  fpx_tip_rm: number;
  urgency_text: string;
  banner_active: boolean;
  banner_text: string;
  last_updated_label: string;
  supporters: PublicSupporter[];
  tracking?: TrackingPublicConfig;
}

const BANK_ACCOUNT = '02057010044120';
const SHARE_TEXT =
  'Jom bersama infaq & wakaf pembinaan kompleks baharu Sekolah Rendah Islam Al-Islah (SRAI) Kulim (1 Lot = RM200). 85% sudah siap: https://infaq.danasrai.com';

let currentFpxTipRm = 1.5;

function formatRm(amount: number): string {
  return `RM${amount.toLocaleString('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatRmMillions(amount: number): string {
  return `RM${(amount / 1_000_000).toFixed(2)} juta`;
}

function formatRelativeTimeMalay(isoString: string): string {
  const ts = Date.parse(isoString);
  if (Number.isNaN(ts)) return 'Baru sebentar tadi';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Baru sebentar tadi';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} minit lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) return `${diffDay} hari lalu`;
  return new Date(ts).toLocaleDateString('ms-MY', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function renderSupporters(supporters: PublicSupporter[], lotPriceRm: number): void {
  const listEl = document.getElementById('supporters-list');
  const badgeEl = document.getElementById('supporters-tab-badge');
  if (!listEl) return;

  listEl.replaceChildren();

  if (badgeEl) {
    if (supporters.length > 0) {
      badgeEl.textContent = String(supporters.length);
      badgeEl.classList.remove('hidden');
    } else {
      badgeEl.classList.add('hidden');
    }
  }

  if (supporters.length === 0) {
    const emptyDiv = document.createElement('div');
    emptyDiv.className = 'p-6 text-center text-sm text-slate-500';
    emptyDiv.textContent =
      'Jadilah antara penyumbang terawal melalui portal baharu ini hari ini. Semoga setiap ringgit menjadi saham pahala berterusan.';
    listEl.appendChild(emptyDiv);
    return;
  }

  for (const s of supporters) {
    const row = document.createElement('div');
    row.className = 'p-4 flex items-center justify-between gap-3';

    const left = document.createElement('div');
    left.className = 'flex items-center gap-3 min-w-0';

    const avatar = document.createElement('div');
    avatar.className =
      'w-9 h-9 rounded-full bg-teal-50 border border-teal-200 text-[#17205e] font-bold text-xs flex items-center justify-center shrink-0';
    avatar.textContent = (s.display_name || 'H').charAt(0).toUpperCase();

    const info = document.createElement('div');
    info.className = 'min-w-0';

    const nameEl = document.createElement('p');
    nameEl.className = 'text-sm font-semibold text-slate-900 truncate';
    nameEl.textContent = s.display_name || 'Hamba Allah';

    const timeEl = document.createElement('p');
    timeEl.className = 'text-xs text-slate-500';
    const amountRm = s.donation_sen / 100;
    const lotNote =
      lotPriceRm > 0 && amountRm >= lotPriceRm && amountRm % lotPriceRm === 0
        ? ` • ${amountRm / lotPriceRm} Lot Wakaf`
        : '';
    timeEl.textContent = `${formatRelativeTimeMalay(s.paid_at)}${lotNote}`;

    info.append(nameEl, timeEl);
    left.append(avatar, info);

    const amountEl = document.createElement('span');
    amountEl.className =
      'shrink-0 font-display font-bold text-sm text-[#0d9488] tabular-nums bg-teal-50 px-2.5 py-1 rounded-lg';
    amountEl.textContent = formatRm(amountRm);

    row.append(left, amountEl);
    listEl.appendChild(row);
  }
}

async function hydrateStats(): Promise<void> {
  try {
    const res = await fetch('/api/stats', { headers: { Accept: 'application/json' } });
    if (!res.ok) return;
    const data = (await res.json()) as StatsResponse;

    currentFpxTipRm = Number.isFinite(data.fpx_tip_rm) ? data.fpx_tip_rm : 1.5;

    const progressAmountEl = document.getElementById('progress-amount');
    if (progressAmountEl) progressAmountEl.textContent = formatRm(data.collected_rm);

    const targetEl = document.getElementById('target-amount');
    if (targetEl) targetEl.textContent = formatRmMillions(data.target_rm);

    const barEl = document.getElementById('progress-bar-fill') as HTMLProgressElement | null;
    if (barEl) barEl.value = Math.min(100, Math.max(0, data.progress_pct));

    const pctEl = document.getElementById('progress-pct');
    if (pctEl) pctEl.textContent = `${data.progress_pct}%`;

    const remainingEl = document.getElementById('remaining-amount');
    if (remainingEl) remainingEl.textContent = formatRmMillions(data.remaining_rm);

    const physicalEl = document.getElementById('physical-pct');
    if (physicalEl) physicalEl.textContent = `${data.physical_progress_pct}%`;

    const donorCountEl = document.getElementById('live-donor-count');
    if (donorCountEl && data.billplz_donor_count > 0) {
      donorCountEl.textContent = `${data.billplz_donor_count} transaksi`;
    }

    const updatedEl = document.getElementById('last-updated-label');
    if (updatedEl && data.last_updated_label) updatedEl.textContent = data.last_updated_label;

    const urgencyEl = document.getElementById('urgency-pill-text');
    if (urgencyEl && data.urgency_text) urgencyEl.textContent = data.urgency_text;

    const mobilePctEl = document.getElementById('mobile-bar-pct');
    if (mobilePctEl) mobilePctEl.textContent = `${data.progress_pct}% terkumpul`;

    const fpxTipLabel = document.getElementById('fpx-tip-label');
    if (fpxTipLabel) fpxTipLabel.textContent = formatRm(currentFpxTipRm);

    const annBar = document.getElementById('announcement-bar');
    const annText = document.getElementById('announcement-bar-text');
    if (annBar && annText) {
      if (data.banner_active && data.banner_text) {
        annText.textContent = data.banner_text;
        annBar.classList.remove('hidden');
      } else {
        annBar.classList.add('hidden');
      }
    }

    renderSupporters(data.supporters ?? [], data.lot_price_rm || 200);
    updateCheckoutSummary();
    initTrackingFromApi(data.tracking);
    trackSraiEvent('page_view', 'home');
  } catch {
    // Keep server-rendered fallback values silently on network hiccup
  }
}

function initGallery(): void {
  const mainImg = document.getElementById('hero-main-img') as HTMLImageElement | null;
  const mainCaption = document.getElementById('hero-main-caption');
  const mainDate = document.getElementById('hero-main-date');
  const thumbs = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-gallery-thumb]'));

  for (const btn of thumbs) {
    btn.addEventListener('click', () => {
      const src = btn.dataset.src ?? '';
      const alt = btn.dataset.alt ?? '';
      const caption = btn.dataset.caption ?? '';
      const date = btn.dataset.date ?? '';
      if (mainImg && src) {
        mainImg.src = src;
        mainImg.alt = alt;
      }
      if (mainCaption) mainCaption.textContent = caption;
      if (mainDate) mainDate.textContent = date;

      for (const other of thumbs) {
        other.classList.remove('border-[#0d9488]', 'ring-2', 'ring-teal-500/20');
        other.classList.add('border-transparent');
      }
      btn.classList.remove('border-transparent');
      btn.classList.add('border-[#0d9488]', 'ring-2', 'ring-teal-500/20');
    });
  }
}

function initContentTabs(): void {
  const tabBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-tab-target]'));
  const panels = Array.from(document.querySelectorAll<HTMLElement>('[data-tab-panel]'));

  for (const btn of tabBtns) {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.tabTarget;
      for (const other of tabBtns) {
        const active = other === btn;
        other.setAttribute('aria-selected', String(active));
        other.classList.toggle('tab-btn-active', active);
      }
      for (const panel of panels) {
        panel.classList.toggle('hidden', panel.id !== targetId);
      }
    });
  }
}

function initWidgetModeTabs(): void {
  const infaqBtn = document.getElementById('mode-tab-infaq');
  const zakatBtn = document.getElementById('mode-tab-zakat');
  const infaqPanel = document.getElementById('infaq-tab-panel');
  const zakatPanel = document.getElementById('zakat-tab-panel');
  if (!infaqBtn || !zakatBtn || !infaqPanel || !zakatPanel) return;

  const setMode = (mode: 'infaq' | 'zakat') => {
    const isInfaq = mode === 'infaq';
    infaqPanel.classList.toggle('hidden', !isInfaq);
    zakatPanel.classList.toggle('hidden', isInfaq);
    infaqBtn.setAttribute('aria-selected', String(isInfaq));
    zakatBtn.setAttribute('aria-selected', String(!isInfaq));

    infaqBtn.className = isInfaq
      ? 'py-3.5 px-3 text-xs sm:text-sm font-bold text-[#17205e] bg-white border-b-2 border-[#0d9488] transition-colors'
      : 'py-3.5 px-3 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#17205e] border-b-2 border-transparent transition-colors';
    zakatBtn.className = !isInfaq
      ? 'py-3.5 px-3 text-xs sm:text-sm font-bold text-[#17205e] bg-white border-b-2 border-[#0d9488] transition-colors'
      : 'py-3.5 px-3 text-xs sm:text-sm font-semibold text-slate-600 hover:text-[#17205e] border-b-2 border-transparent transition-colors';
  };

  infaqBtn.addEventListener('click', () => setMode('infaq'));
  zakatBtn.addEventListener('click', () => setMode('zakat'));
}

function updateCheckoutSummary(): void {
  const amountInput = document.getElementById('custom-amount-input') as HTMLInputElement | null;
  const tipCheckbox = document.getElementById('fpx-tip-checkbox') as HTMLInputElement | null;
  const infaqEl = document.getElementById('summary-infaq');
  const tipRow = document.getElementById('summary-tip-row');
  const tipEl = document.getElementById('summary-tip');
  const totalEl = document.getElementById('summary-total');
  const submitBtn = document.getElementById('donate-submit-btn');

  const raw = Number(amountInput?.value ?? 0);
  const infaq = Number.isFinite(raw) && raw > 0 ? raw : 0;
  const includeTip = Boolean(tipCheckbox?.checked);
  const tip = includeTip ? currentFpxTipRm : 0;
  const total = infaq + tip;

  if (infaqEl) infaqEl.textContent = formatRm(infaq);
  if (tipEl) tipEl.textContent = formatRm(tip);
  if (tipRow) tipRow.classList.toggle('hidden', !includeTip);
  if (totalEl) totalEl.textContent = formatRm(total);
  if (submitBtn && !submitBtn.hasAttribute('data-loading')) {
    submitBtn.textContent = `Teruskan ke Pembayaran FPX (${formatRm(total)})`;
  }
}

function initDonationForm(): void {
  const levelBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-giving-level]'));
  const amountInput = document.getElementById('custom-amount-input') as HTMLInputElement | null;
  const tipCheckbox = document.getElementById('fpx-tip-checkbox') as HTMLInputElement | null;
  const niatRadios = Array.from(document.querySelectorAll<HTMLInputElement>('input[name="niat_type"]'));
  const niatWrapper = document.getElementById('niat-name-wrapper');
  const form = document.getElementById('donation-form') as HTMLFormElement | null;
  const errorBox = document.getElementById('form-error-box');
  const submitBtn = document.getElementById('donate-submit-btn') as HTMLButtonElement | null;

  const setActiveLevelCard = (amount: number) => {
    for (const btn of levelBtns) {
      const btnAmount = Number(btn.dataset.amount ?? 0);
      const isMatch = btnAmount === amount;
      btn.classList.toggle('giving-card-active', isMatch);
      btn.classList.toggle('border-[#0d9488]', isMatch);
      btn.classList.toggle('border-slate-200', !isMatch);
    }
  };

  for (const btn of levelBtns) {
    btn.addEventListener('click', () => {
      const val = Number(btn.dataset.amount ?? 200);
      if (amountInput) amountInput.value = String(val);
      setActiveLevelCard(val);
      updateCheckoutSummary();
      trackSraiEvent('select_amount', val === 200 ? 'lot_200' : 'preset');
    });
  }

  amountInput?.addEventListener('input', () => {
    setActiveLevelCard(Number(amountInput.value));
    updateCheckoutSummary();
    trackSraiEvent('select_amount', 'custom');
  });

  const markCheckoutBegun = () => trackSraiEvent('begin_checkout', '_all');
  form?.querySelector<HTMLInputElement>('input[name="donor_name"]')?.addEventListener('focus', markCheckoutBegun, { once: true });
  form?.querySelector<HTMLInputElement>('input[name="donor_phone"]')?.addEventListener('focus', markCheckoutBegun, { once: true });
  form?.querySelector<HTMLInputElement>('input[name="donor_email"]')?.addEventListener('focus', markCheckoutBegun, { once: true });

  tipCheckbox?.addEventListener('change', updateCheckoutSummary);

  for (const radio of niatRadios) {
    radio.addEventListener('change', () => {
      const selected = form?.querySelector<HTMLInputElement>('input[name="niat_type"]:checked')?.value;
      niatWrapper?.classList.toggle('hidden', selected !== 'arwah_parent');
    });
  }

  const showError = (msg: string) => {
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.classList.remove('hidden');
  };

  const clearError = () => {
    if (!errorBox) return;
    errorBox.textContent = '';
    errorBox.classList.add('hidden');
  };

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearError();

    const fd = new FormData(form);
    const donationRm = Number(fd.get('donation_rm') ?? 0);
    const donorName = String(fd.get('donor_name') ?? '').trim();
    const donorEmail = String(fd.get('donor_email') ?? '').trim();
    const donorPhone = String(fd.get('donor_phone') ?? '').trim();
    const niatType = String(fd.get('niat_type') ?? 'self');
    const niatName = String(fd.get('niat_name') ?? '').trim();
    const isAnonymous = Boolean(fd.get('is_anonymous'));
    const coverFpxFee = Boolean(fd.get('cover_fpx_fee'));
    const website = String(fd.get('website') ?? '');

    if (!Number.isFinite(donationRm) || donationRm < 10 || donationRm > 30000) {
      showError('Sila masukkan jumlah sumbangan antara RM10 hingga RM30,000.');
      return;
    }
    if (donorName.length < 2) {
      showError('Sila masukkan nama penuh anda.');
      return;
    }
    if (!donorEmail && !donorPhone) {
      showError('Sila isi sekurang-kurangnya alamat emel atau nombor telefon untuk resit Billplz.');
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.setAttribute('data-loading', 'true');
      submitBtn.textContent = 'Menghubungkan ke Billplz FPX…';
    }

    try {
      const response = await fetch('/api/donate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          donation_rm: donationRm,
          cover_fpx_fee: coverFpxFee,
          donor_name: donorName,
          donor_email: donorEmail,
          donor_phone: donorPhone,
          is_anonymous: isAnonymous,
          niat_type: niatType,
          niat_name: niatName,
          website,
          attribution: getActiveAttribution(),
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as {
        checkout_url?: string;
        error?: string;
      };

      if (!response.ok || !payload.checkout_url) {
        showError(payload.error || 'Gagal memulakan transaksi Billplz. Sila cuba semula.');
        return;
      }

      window.location.assign(payload.checkout_url);
    } catch {
      showError('Ralat rangkaian. Sila semak sambungan internet anda dan cuba lagi.');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.removeAttribute('data-loading');
        updateCheckoutSummary();
      }
    }
  });
}

function initCopyAndShare(): void {
  const copyBankBtn = document.getElementById('copy-bank-btn');
  const copyBankLabel = document.getElementById('copy-bank-label');
  copyBankBtn?.addEventListener('click', async () => {
    trackSraiEvent('manual_intent', 'bank_copy');
    try {
      await navigator.clipboard.writeText(BANK_ACCOUNT);
      if (copyBankLabel) {
        copyBankLabel.textContent = 'Disalin ✓';
        setTimeout(() => {
          copyBankLabel.textContent = 'Salin No. Akaun';
        }, 2000);
      }
    } catch {
      // Clipboard blocked on insecure context
    }
  });

  const copyLinkBtn = document.getElementById('copy-link-btn');
  const copyLinkLabel = document.getElementById('copy-link-label');
  copyLinkBtn?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      if (copyLinkLabel) {
        copyLinkLabel.textContent = 'Disalin ✓';
        setTimeout(() => {
          copyLinkLabel.textContent = 'Salin Pautan';
        }, 2000);
      }
    } catch {
      // ignore
    }
  });

  for (const waAnchor of Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href*="wa.me/"]'))) {
    waAnchor.addEventListener('click', () => {
      try {
        const parsed = new URL(waAnchor.href);
        const currentText = parsed.searchParams.get('text') ?? 'Assalamualaikum PIC SRAI Kulim, saya ingin bertanya mengenai Dana Pembinaan SRAI.';
        parsed.searchParams.set('text', appendNeutralFormRef(currentText));
        waAnchor.href = parsed.toString();
      } catch {
        // ignore invalid href
      }
    });
  }

  document.getElementById('qr-modal-open-btn')?.addEventListener('click', () => {
    trackSraiEvent('manual_intent', 'qr_open');
  });

  const openWaShare = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(SHARE_TEXT)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  document.getElementById('share-wa-btn')?.addEventListener('click', openWaShare);
  document.getElementById('mobile-share-wa-btn')?.addEventListener('click', openWaShare);
}

initGallery();
initContentTabs();
initWidgetModeTabs();
initDonationForm();
initCopyAndShare();
updateCheckoutSummary();
void hydrateStats();

export {};
