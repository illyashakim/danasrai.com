/**
 * Google Apps Script — Auto-Log Transaksi Billplz ke Google Sheet SRAI Kulim
 *
 * Cara Pasang (3 minit):
 * 1. Buka Google Sheet konfigurasi Dana SRAI -> Extensions -> Apps Script.
 * 2. Tampal seluruh fail ini ke Code.gs.
 * 3. Buka Project Settings -> Script Properties -> tambah:
 *      GAS_LOG_SECRET = <kata laluan rawak yang sama dengan Cloudflare Secret GAS_LOG_SECRET>
 * 4. Klik Deploy -> New deployment -> Web app:
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 5. Salin Web App URL (https://script.google.com/macros/s/.../exec) dan simpan ke Cloudflare:
 *      npx wrangler secret put GAS_LOG_WEBHOOK_URL
 *      npx wrangler secret put GAS_LOG_SECRET
 */

const SHEET_TAB_NAME = 'Rekod Billplz';
const HEADERS = [
  'Tarikh & Masa (MYT)',
  'Billplz ID',
  'Nama Penderma',
  'Nama Paparan',
  'Anonim',
  'Infaq (RM)',
  'Caj FPX (RM)',
  'Jumlah Bayaran (RM)',
  'Jenis Niat',
  'Niat / Nama Ibu Bapa / Arwah',
  'Emel',
  'Telefon',
];

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var payload = JSON.parse(e.postData && e.postData.contents ? e.postData.contents : '{}');
    var expectedSecret = PropertiesService.getScriptProperties().getProperty('GAS_LOG_SECRET') || '';

    if (!expectedSecret || payload.secret !== expectedSecret) {
      return jsonOut({ ok: false, error: 'Unauthorized' });
    }

    var billId = String(payload.bill_id || '').trim();
    if (!billId) {
      return jsonOut({ ok: false, error: 'Missing bill_id' });
    }

    lock.waitLock(10000);

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName(SHEET_TAB_NAME);
    if (!sheet) {
      sheet = ss.insertSheet(SHEET_TAB_NAME);
      sheet.appendRow(HEADERS);
      sheet.setFrozenRows(1);
    }

    // Idempotency check: skip if bill_id already exists in column B
    var lastRow = sheet.getLastRow();
    if (lastRow > 1) {
      var existingIds = sheet.getRange(2, 2, lastRow - 1, 1).getValues();
      for (var i = 0; i < existingIds.length; i++) {
        if (String(existingIds[i][0]).trim() === billId) {
          return jsonOut({ ok: true, duplicate: true });
        }
      }
    }

    var paidDate = payload.paid_at_utc ? new Date(payload.paid_at_utc) : new Date();
    var formattedMyt = Utilities.formatDate(paidDate, 'Asia/Kuala_Lumpur', 'yyyy-MM-dd HH:mm:ss');
    var phoneRaw = String(payload.donor_phone || '').trim();

    sheet.appendRow([
      formattedMyt,
      safeCell(billId),
      safeCell(payload.donor_name),
      safeCell(payload.display_name),
      payload.is_anonymous ? 'Ya' : 'Tidak',
      Number(payload.donation_rm || 0),
      Number(payload.fee_tip_rm || 0),
      Number(payload.total_rm || 0),
      payload.niat_type === 'arwah_parent' ? 'Wakaf Ibu Bapa / Arwah' : 'Diri Sendiri & Keluarga',
      safeCell(payload.niat_name),
      safeCell(payload.donor_email),
      phoneRaw ? "'" + phoneRaw.replace(/^'+/, '') : '',
    ]);

    return jsonOut({ ok: true });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  } finally {
    try {
      lock.releaseLock();
    } catch (_) {}
  }
}

function safeCell(value) {
  var s = String(value == null ? '' : value);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
