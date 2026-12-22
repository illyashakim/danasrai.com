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
