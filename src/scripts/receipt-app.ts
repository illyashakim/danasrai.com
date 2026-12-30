import type { TrackingPublicConfig } from '../lib/marketing.ts';
import { initTrackingFromApi } from './srai-tracker.ts';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

interface ReceiptResponse {
  bill_id: string;
  status: 'paid' | 'failed' | 'pending';
  donation_rm: number;
  fee_tip_rm: number;
  total_rm: number;
  donor_name: string;
  niat_type: 'self' | 'arwah_parent';
  niat_name: string | null;
  paid_at: string | null;
  ads_conversion_send_to: string | null;
  tracking?: TrackingPublicConfig;
}

const SHARE_TEXT =
  'Alhamdulillah saya baru selesai menyumbang untuk pembinaan kompleks baharu SRAI Kulim. Jom sama-sama infaq (1 Lot = RM200): https://infaq.danasrai.com';

function formatRm(amount: number): string {
  return `RM${amount.toLocaleString('en-MY', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatMytDate(iso: string | null): string {
  if (!iso) return 'Baru sebentar tadi';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('ms-MY', {
    timeZone: 'Asia/Kuala_Lumpur',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

function showFallback(message?: string): void {
  document.getElementById('receipt-loading')?.classList.add('hidden');
  document.getElementById('receipt-verified')?.classList.add('hidden');
  const fallback = document.getElementById('receipt-fallback');
  const msgEl = document.getElementById('receipt-fallback-msg');
  if (msgEl && message) msgEl.textContent = message;
  fallback?.classList.remove('hidden');
}

function fireGoogleAdsConversionOnce(receipt: ReceiptResponse): void {
  if (receipt.status !== 'paid' || !receipt.ads_conversion_send_to) return;
  const storageKey = `gads_conv_${receipt.bill_id}`;
  try {
    if (window.sessionStorage.getItem(storageKey) === '1') return;
  } catch {
    // sessionStorage unavailable; still avoid crashing
  }

  if (typeof window.gtag === 'function') {
    window.gtag('event', 'conversion', {
      send_to: receipt.ads_conversion_send_to,
      value: receipt.donation_rm,
      currency: 'MYR',
      transaction_id: receipt.bill_id,
    });
    try {
      window.sessionStorage.setItem(storageKey, '1');
    } catch {
      // ignore
    }
  }
}

async function initReceipt(): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const id = (params.get('billplz[id]') ?? params.get('id') ?? '').trim();
  const paid = (params.get('billplz[paid]') ?? params.get('paid') ?? '').trim();
  const paidAt = (params.get('billplz[paid_at]') ?? params.get('paid_at') ?? '').trim();
  const xSignature = (params.get('billplz[x_signature]') ?? params.get('x_signature') ?? '').trim();

  if (paid === 'false') {
    window.location.replace('/pembayaran-gagal');
    return;
  }

  if (!id || !paid || !xSignature) {
    showFallback();
    return;
  }

  try {
    const query = new URLSearchParams({
      'billplz[id]': id,
      'billplz[paid]': paid,
      'billplz[paid_at]': paidAt,
      'billplz[x_signature]': xSignature,
    });
    const res = await fetch(`/api/receipt?${query.toString()}`, {
      headers: { Accept: 'application/json' },
    });

    if (!res.ok) {
      showFallback('Pengesahan resit tidak berjaya. Jika wang telah ditolak, sila semak resit rasmi daripada Billplz di emel/SMS anda atau hubungi PIC kami.');
      return;
    }

    const receipt = (await res.json()) as ReceiptResponse;
    if (receipt.status === 'failed') {
      window.location.replace('/pembayaran-gagal');
      return;
    }

    if (receipt.status !== 'paid') {
      showFallback('Bayaran anda masih dalam proses pengesahan oleh pihak bank. Resit rasmi akan dihantar oleh Billplz sebaik transaksi disahkan.');
      return;
    }

    const setText = (elId: string, value: string) => {
      const el = document.getElementById(elId);
      if (el) el.textContent = value;
    };

    setText('receipt-bill-id', receipt.bill_id);
    setText('receipt-donor-name', receipt.donor_name);
    setText('receipt-paid-at', formatMytDate(receipt.paid_at));
    setText('receipt-donation-rm', formatRm(receipt.donation_rm));
    setText('receipt-total-rm', formatRm(receipt.total_rm));

    if (receipt.fee_tip_rm > 0) {
      setText('receipt-tip-rm', formatRm(receipt.fee_tip_rm));
      document.getElementById('receipt-tip-row')?.classList.remove('hidden');
    }

    if (receipt.niat_type === 'arwah_parent' && receipt.niat_name) {
      setText('receipt-niat-name', receipt.niat_name);
      document.getElementById('receipt-niat-box')?.classList.remove('hidden');
    }

    document.getElementById('receipt-loading')?.classList.add('hidden');
    document.getElementById('receipt-verified')?.classList.remove('hidden');

    initTrackingFromApi(receipt.tracking);
    fireGoogleAdsConversionOnce(receipt);
  } catch {
    showFallback('Ralat sambungan semasa mengesahkan resit. Sila muat semula halaman ini sebentar lagi.');
  }
}

document.getElementById('print-receipt-btn')?.addEventListener('click', () => {
  window.print();
});

document.getElementById('receipt-share-wa-btn')?.addEventListener('click', () => {
  const url = `https://wa.me/?text=${encodeURIComponent(SHARE_TEXT)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
});

void initReceipt();

export {};
