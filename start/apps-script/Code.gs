/**
 * Anarchy Finance funnel: receives submissions from anarchyfinance.com.au/start,
 * saves each one as a row in this Google Sheet, and emails a lead alert.
 *
 * Three kinds of message arrive from the page:
 *   progress  answers so far, sent after every step (never contact details) -> "Drop-offs" tab
 *   lead      name, email and consent from the funnel's email page          -> "Leads" tab (no email yet)
 *   lead_phone phone and text/call from the last page                      -> completes the "Leads" row + email
 *   booking   whether they booked a call or asked to be contacted          -> updates their "Leads" row
 *   contact   the main site's Contact form                                 -> "Contact enquiries" tab + email
 *   checklist the First Home Buyer Checklist download form                 -> "Checklist downloads" tab,
 *             emails the checklist PDF to the person, and a short alert to you
 *
 *   calculator borrowing calculator results                               -> "Calculator leads" tab,
 *             emails the person a PDF snapshot built here from the figures, and alerts you
 *
 * The message kind is read from "type" (or "source", for the site forms).
 *
 * Setup steps are in SETUP.md next to this file.
 */

// Where lead alerts go. Change this if alerts should go to a different inbox.
const NOTIFY_EMAIL = 'nic@anarchyfinance.com.au';
const SHEET_NAME = 'Leads';
const PROGRESS_SHEET_NAME = 'Drop-offs';
const CONTACT_SHEET_NAME = 'Contact enquiries';
const CHECKLIST_SHEET_NAME = 'Checklist downloads';

// Google Drive file ID of the First Home Buyer Checklist PDF. Open the PDF in Drive, choose
// Share > Copy link, and paste the long ID between /d/ and /view here.
const CHECKLIST_FILE_ID = '';

const CALCULATOR_SHEET_NAME = 'Calculator leads';

const TRACKING_COLUMNS = [
  ['utm_source', 'utm_source'],
  ['utm_medium', 'utm_medium'],
  ['utm_campaign', 'utm_campaign'],
  ['src', 'src'],
  ['page', 'Page'],
  ['referrer', 'Referrer'],
];

const CONTACT_COLUMNS = [
  ['received_at', 'Received'],
  ['topic', 'Topic'],
  ['first_name', 'First name'],
  ['surname', 'Surname'],
  ['email', 'Email'],
  ['phone', 'Phone'],
  ['best_time', 'Best time to call'],
  ['message', 'Message'],
].concat(TRACKING_COLUMNS);

const CALCULATOR_COLUMNS = [
  ['received_at', 'Received'],
  ['first_name', 'First name'],
  ['email', 'Email'],
  ['marketing_consent', 'Marketing consent'],
  ['borrowing', 'Estimated borrowing'],
  ['range_low', 'Range low'],
  ['range_high', 'Range high'],
  ['price', 'Price'],
  ['rate', 'Rate %'],
  ['applicants', 'Applicants'],
  ['dependants', 'Dependants'],
  ['first_home_buyer', 'First home buyer'],
  ['purpose', 'Purpose'],
  ['savings', 'Savings'],
].concat(TRACKING_COLUMNS);

const CHECKLIST_COLUMNS = [
  ['received_at', 'Received'],
  ['first_name', 'First name'],
  ['email', 'Email'],
  ['phone', 'Phone'],
  ['marketing_consent', 'Marketing consent'],
  ['sent', 'Checklist emailed'],
].concat(TRACKING_COLUMNS);

// Column order in the sheet. [key sent by the form, column heading]
const COLUMNS = [
  ['received_at', 'Received'],
  ['next_step', 'Next step'],
  ['first_name', 'First name'],
  ['surname', 'Surname'],
  ['email', 'Email'],
  ['phone', 'Phone'],
  ['contact_pref', 'Contact by'],
  ['goal', 'Goal'],
  ['timeline', 'Timeline'],
  ['deposit', 'Deposit'],
  ['income', 'Household income'],
  ['employment', 'Employment'],
  ['debts', 'Debts'],
  ['property_type', 'Property type'],
  ['budget', 'Price range'],
  ['refi_reason', 'Refi reason'],
  ['refi_owe', 'Refi loan size'],
  ['refi_use', 'Refi owner-occ / investment'],
  ['refi_timing', 'Refi timing'],
  ['consent', 'Privacy consent'],
  ['consent_version', 'Consent wording version'],
  ['utm_source', 'utm_source'],
  ['utm_medium', 'utm_medium'],
  ['utm_campaign', 'utm_campaign'],
  ['utm_term', 'utm_term'],
  ['utm_content', 'utm_content'],
  ['gclid', 'gclid'],
  ['fbclid', 'fbclid'],
  ['src', 'src'],
  ['referrer', 'Referrer'],
  ['path', 'Steps taken'],
  ['session', 'Session ID'],
];

// Columns for the Drop-offs tab: one row per visitor, updated as they move through.
const PROGRESS_COLUMNS = [
  ['session', 'Session ID'],
  ['started_at', 'Started'],
  ['updated_at', 'Last activity'],
  ['status', 'Status'],
  ['step', 'Last step reached'],
  ['goal', 'Goal'],
  ['first_name', 'First name'],
  ['timeline', 'Timeline'],
  ['deposit', 'Deposit'],
  ['income', 'Household income'],
  ['employment', 'Employment'],
  ['debts', 'Debts'],
  ['property_type', 'Property type'],
  ['budget', 'Price range'],
  ['refi_reason', 'Refi reason'],
  ['refi_owe', 'Refi loan size'],
  ['refi_use', 'Refi owner-occ / investment'],
  ['refi_timing', 'Refi timing'],
  ['utm_source', 'utm_source'],
  ['utm_medium', 'utm_medium'],
  ['utm_campaign', 'utm_campaign'],
  ['src', 'src'],
  ['referrer', 'Referrer'],
  ['path', 'Steps taken'],
];

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || '';
    if (raw.length > 60000) return reply({ ok: false, error: 'too_large' });
    const d = JSON.parse(raw);
    const session = clean(d.session).slice(0, 64);

    const type = d.type || d.source;
    if (type === 'progress') return saveProgress(d, session);
    if (type === 'booking') return saveBooking(d, session);
    if (type === 'contact') return saveContact(d);
    if (type === 'checklist') return saveChecklist(d);
    if (type === 'calculator') return saveCalculator(d);
    if (type === 'lead_phone') return saveLeadPhone(d, session);

    // Spam checks: hidden honeypot field filled in, or the funnel finished impossibly fast.
    // Pretend it worked so bots get no signal.
    if (d.website || Number(d.elapsed_ms) < 4000) return reply({ ok: true });

    const email = clean(d.email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return reply({ ok: false, error: 'invalid_email' });
    if (d.consent !== true) return reply({ ok: false, error: 'no_consent' });

    const row = {};
    COLUMNS.forEach(function (c) { row[c[0]] = clean(d[c[0]]); });
    row.received_at = new Date();
    row.consent = d.consent === true ? 'Yes' : 'No';
    row.next_step = 'Left before giving phone';

    withLock(function () {
      const sheet = getSheet(SHEET_NAME, COLUMNS);
      const values = COLUMNS.map(function (c) { return row[c[0]]; });
      // One row per visitor: if they went back and changed their email, update the same row.
      const found = session ? findRow(sheet, session, colOf(COLUMNS, 'session')) : null;
      if (found) sheet.getRange(found.row, 1, 1, values.length).setValues([values]);
      else sheet.appendRow(values);
      if (session) {
        const p = findRow(getSheet(PROGRESS_SHEET_NAME, PROGRESS_COLUMNS), session);
        if (p) p.sheet.getRange(p.row, colOf(PROGRESS_COLUMNS, 'status')).setValue('Completed');
      }
    });

    // The alert email goes out once they add their phone number (saveLeadPhone).
    return reply({ ok: true });
  } catch (err) {
    console.error(err);
    return reply({ ok: false, error: 'server_error' });
  }
}

// Visiting the web app URL in a browser just confirms it is running.
function doGet() {
  return reply({ ok: true, service: 'Anarchy Finance funnel' });
}

// Spam checks shared by the site forms. elapsed_ms is optional for them.
function looksLikeSpam(d) {
  return !!d.website || (d.elapsed_ms !== undefined && Number(d.elapsed_ms) < 3000);
}
function validEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
function recentlySeen(prefix, email) {
  const cache = CacheService.getScriptCache();
  const key = prefix + Utilities.base64EncodeWebSafe(email.toLowerCase());
  if (cache.get(key)) return true;
  cache.put(key, '1', 120);
  return false;
}
function toRow(columns, d, extra) {
  return columns.map(function (c) {
    if (extra && Object.prototype.hasOwnProperty.call(extra, c[0])) return extra[c[0]];
    return c[0] === 'message' ? clean(d[c[0]], 3000) : clean(d[c[0]]);
  });
}

// Main site Contact form.
function saveContact(d) {
  if (looksLikeSpam(d)) return reply({ ok: true });
  const email = clean(d.email);
  if (!validEmail(email)) return reply({ ok: false, error: 'invalid_email' });
  if (recentlySeen('contact_', email)) return reply({ ok: true });
  const row = toRow(CONTACT_COLUMNS, d, { received_at: new Date() });
  withLock(function () { getSheet(CONTACT_SHEET_NAME, CONTACT_COLUMNS).appendRow(row); });
  const name = (clean(d.first_name) + ' ' + clean(d.surname)).trim() || email;
  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    replyTo: email,
    subject: 'Website enquiry: ' + name + (d.topic ? ' (' + clean(d.topic) + ')' : ''),
    body: CONTACT_COLUMNS.map(function (c, i) { return row[i] === '' ? null : c[1] + ': ' + row[i]; }).filter(String).join('\n'),
  });
  return reply({ ok: true });
}

// First Home Buyer Checklist download: save, email the PDF to them, alert you.
function saveChecklist(d) {
  if (looksLikeSpam(d)) return reply({ ok: true });
  const email = clean(d.email);
  if (!validEmail(email)) return reply({ ok: false, error: 'invalid_email' });
  const phone = clean(d.phone);
  if (recentlySeen('checklist_', email)) return reply({ ok: true });
  const first = clean(d.first_name);
  let sent = 'No';
  if (CHECKLIST_FILE_ID) {
    const pdf = DriveApp.getFileById(CHECKLIST_FILE_ID).getBlob();
    MailApp.sendEmail({
      to: email,
      replyTo: NOTIFY_EMAIL,
      name: 'Anarchy Finance',
      subject: 'Your First Home Buyer Checklist',
      body: 'Hi ' + (first || 'there') + ',\n\nThanks for downloading the First Home Buyer Checklist. It\'s attached to this email.\n\n'
        + 'If you\'d like to talk through where you\'re at, just reply to this email or book a time at https://anarchyfinance.com.au/start/\n\n'
        + 'Nic\nAnarchy Finance',
      attachments: [pdf],
    });
    sent = 'Yes';
  }
  const row = toRow(CHECKLIST_COLUMNS, d, {
    received_at: new Date(),
    marketing_consent: d.marketing_consent === true ? 'Yes' : 'No',
    sent: sent,
  });
  withLock(function () { getSheet(CHECKLIST_SHEET_NAME, CHECKLIST_COLUMNS).appendRow(row); });
  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    subject: 'Checklist download: ' + (first || email),
    body: 'Name: ' + first + '\nEmail: ' + email + (phone ? '\nPhone: ' + phone : '') + '\nMarketing consent: ' + row[4] + '\nChecklist emailed: ' + sent
      + (sent === 'No' ? '\n\nCHECKLIST_FILE_ID is not set in the script, so the PDF was not sent. Please send it manually.' : ''),
  });
  return reply({ ok: true });
}

// Borrowing calculator: save, email them a PDF snapshot, alert you.
// The PDF is built here from the figures (any pdf_base64 sent by the page is ignored), so this
// endpoint can't be used to send arbitrary attachments from your email account.
function saveCalculator(d) {
  if (looksLikeSpam(d)) return reply({ ok: true });
  const email = clean(d.email);
  if (!validEmail(email)) return reply({ ok: false, error: 'invalid_email' });
  if (recentlySeen('calc_', email)) return reply({ ok: true });

  const num = function (v) { const n = Number(v); return isFinite(n) && n >= 0 && n < 1e9 ? n : ''; };
  const f = {
    first_name: clean(d.first_name, 60),
    borrowing: num(d.borrowing), range_low: num(d.range_low), range_high: num(d.range_high),
    price: num(d.price), rate: num(d.rate), applicants: num(d.applicants), dependants: num(d.dependants),
    savings: num(d.savings),
    first_home_buyer: d.first_home_buyer === true ? 'Yes' : 'No',
    purpose: d.purpose === 'Invest' ? 'Invest' : 'Live in',
  };
  if (f.borrowing === '') return reply({ ok: false, error: 'invalid_figures' });

  MailApp.sendEmail({
    to: email,
    replyTo: NOTIFY_EMAIL,
    name: 'Anarchy Finance',
    subject: 'Your borrowing power snapshot',
    body: 'Hi ' + (f.first_name || 'there') + ',\n\nThanks for using our borrowing calculator. Your snapshot is attached.\n\n'
      + 'It\'s an estimate only. Every lender assesses things a little differently, so the real number can move either way.\n\n'
      + 'If you\'d like to see what\'s actually possible for you, book a free chat at https://anarchyfinance.com.au/start/ or just reply to this email.\n\n'
      + 'Nic\nAnarchy Finance',
    attachments: [calculatorPdf(f)],
  });

  const row = toRow(CALCULATOR_COLUMNS, d, {
    received_at: new Date(), first_name: f.first_name, email: email,
    marketing_consent: d.marketing_consent === true ? 'Yes' : 'No',
    borrowing: f.borrowing, range_low: f.range_low, range_high: f.range_high, price: f.price, rate: f.rate,
    applicants: f.applicants, dependants: f.dependants, first_home_buyer: f.first_home_buyer,
    purpose: f.purpose, savings: f.savings,
  });
  withLock(function () { getSheet(CALCULATOR_SHEET_NAME, CALCULATOR_COLUMNS).appendRow(row); });

  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    replyTo: email,
    subject: 'Calculator lead: ' + (f.first_name || email) + ' (' + money(f.borrowing) + ')',
    body: 'Name: ' + f.first_name + '\nEmail: ' + email + '\nBorrowing: ' + money(f.borrowing)
      + '\nPrice: ' + money(f.price) + '\nFirst home buyer: ' + f.first_home_buyer + '\nPurpose: ' + f.purpose
      + '\nMarketing consent: ' + (d.marketing_consent === true ? 'Yes' : 'No') + '\n\nFull details are in the Calculator leads tab.',
  });
  return reply({ ok: true });
}

function money(n) {
  return n === '' ? '-' : '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function calculatorPdf(f) {
  const esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const line = function (k, v) { return '<tr><td>' + k + '</td><td><b>' + esc(v) + '</b></td></tr>'; };
  const html = '<html><body style="font-family:Arial,sans-serif;color:#232F24;padding:32px">'
    + '<div style="font-size:22px;font-weight:bold;letter-spacing:2px">ANARCHY FINANCE</div>'
    + '<h1 style="font-size:26px;margin:28px 0 6px">Your borrowing power snapshot</h1>'
    + '<p style="color:#4d564e">Prepared for ' + esc(f.first_name || 'you') + ' on ' + Utilities.formatDate(new Date(), 'Australia/Sydney', 'd MMMM yyyy') + '</p>'
    + '<div style="background:#F1EFE7;border-radius:10px;padding:20px;margin:20px 0"><div style="color:#4d564e">Estimated borrowing power</div>'
    + '<div style="font-size:34px;font-weight:bold">' + money(f.borrowing) + '</div>'
    + (f.range_low !== '' && f.range_high !== '' ? '<div style="color:#4d564e">Likely range ' + money(f.range_low) + ' to ' + money(f.range_high) + '</div>' : '')
    + '</div><table style="width:100%;border-collapse:collapse;font-size:14px" cellpadding="8">'
    + line('Purchase price', money(f.price)) + line('Savings', money(f.savings))
    + line('Interest rate used', f.rate === '' ? '-' : f.rate + '%') + line('Applicants', f.applicants)
    + line('Dependants', f.dependants) + line('First home buyer', f.first_home_buyer) + line('Purpose', f.purpose)
    + '</table>'
    + '<p style="margin-top:28px">Want to know what\'s actually possible? Book a free chat at <b>anarchyfinance.com.au/start</b></p>'
    + '<p style="font-size:10px;color:#4d564e;margin-top:40px">This is an estimate based on the figures you entered and general assumptions. It is not a loan approval or an offer of credit, '
    + 'and it doesn\'t take your full objectives, financial situation or needs into account. Lenders assess applications differently. '
    + 'Anarchy Finance, Credit Representative 566410 authorised under Australian Credit Licence 389328, ABN 74684223309.</p>'
    + '</body></html>';
  return Utilities.newBlob(html, 'text/html', 'snapshot.html').getAs('application/pdf').setName('Anarchy Finance borrowing power.pdf');
}

// Answers so far, one row per visitor. No contact details arrive here.
function saveProgress(d, session) {
  if (!session || d.website) return reply({ ok: true });
  // Light rate limit: at most one write per visitor every 2 seconds.
  const cache = CacheService.getScriptCache();
  if (cache.get('p_' + session)) return reply({ ok: true });
  cache.put('p_' + session, '1', 2);

  withLock(function () {
    const sheet = getSheet(PROGRESS_SHEET_NAME, PROGRESS_COLUMNS);
    const found = findRow(sheet, session);
    const now = new Date();
    const values = PROGRESS_COLUMNS.map(function (c) {
      switch (c[0]) {
        case 'started_at': return found ? found.values[colOf(PROGRESS_COLUMNS, 'started_at') - 1] : now;
        case 'updated_at': return now;
        case 'status': return found && found.values[colOf(PROGRESS_COLUMNS, 'status') - 1] === 'Completed' ? 'Completed' : 'Dropped off / in progress';
        case 'session': return session;
        default: return clean(d[c[0]]);
      }
    });
    if (found) sheet.getRange(found.row, 1, 1, values.length).setValues([values]);
    else sheet.appendRow(values);
  });
  return reply({ ok: true });
}

// Last page of the funnel: adds phone and text/call to their lead row, then emails the alert.
function saveLeadPhone(d, session) {
  const phone = clean(d.phone);
  if (phone.replace(/\D/g, '').length < 8) return reply({ ok: false, error: 'invalid_phone' });
  if (!session) return reply({ ok: false, error: 'no_session' });
  let row = null;
  withLock(function () {
    const sheet = getSheet(SHEET_NAME, COLUMNS);
    const found = findRow(sheet, session, colOf(COLUMNS, 'session'));
    if (!found) return; // e.g. the email step was dropped as spam
    const set = function (k, v) { sheet.getRange(found.row, colOf(COLUMNS, k)).setValue(v); found.values[colOf(COLUMNS, k) - 1] = v; };
    set('phone', phone);
    set('contact_pref', clean(d.contact_pref));
    set('next_step', 'Choosing a time');
    if (d.path) set('path', clean(d.path, 1000));
    row = {};
    COLUMNS.forEach(function (c, i) { row[c[0]] = found.values[i]; });
  });
  if (row) notify(row);
  return reply({ ok: true });
}

// Booked a call, or asked to be contacted instead.
function saveBooking(d, session) {
  if (!session) return reply({ ok: true });
  const choice = d.booking === 'contact_me' ? 'Wants you to contact them' : d.booking === 'booked' ? 'Says they booked a call' : '';
  if (!choice) return reply({ ok: false, error: 'invalid' });
  let lead = null;
  withLock(function () {
    const sheet = getSheet(SHEET_NAME, COLUMNS);
    const found = findRow(sheet, session, colOf(COLUMNS, 'session'));
    if (!found) return;
    sheet.getRange(found.row, colOf(COLUMNS, 'next_step')).setValue(choice);
    lead = found.values;
  });
  if (lead && d.booking === 'contact_me') {
    const get = function (k) { return lead[colOf(COLUMNS, k) - 1]; };
    MailApp.sendEmail({
      to: NOTIFY_EMAIL,
      replyTo: String(get('email')),
      subject: 'Please contact: ' + (get('first_name') + ' ' + get('surname')).trim() + ' (' + get('goal') + ')',
      body: (get('first_name') + ' ' + get('surname')).trim() + ' would rather you contact them than book a time.\n\n'
        + 'Phone: ' + get('phone') + '\nEmail: ' + get('email') + '\nContact by: ' + get('contact_pref') + '\n\nFull answers are in the Leads sheet.',
    });
  }
  return reply({ ok: true });
}

function getSheet(name, columns) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(columns.map(function (c) { return c[1]; }));
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, columns.length).setFontWeight('bold');
  }
  return sheet;
}

// Finds the row whose given column (default: first) equals key. Returns {sheet, row, values} or null.
function findRow(sheet, key, col) {
  col = col || 1;
  if (!key || sheet.getLastRow() < 2) return null;
  const hit = sheet.getRange(2, col, sheet.getLastRow() - 1, 1).createTextFinder(key).matchEntireCell(true).findNext();
  if (!hit) return null;
  const row = hit.getRow();
  return { sheet: sheet, row: row, values: sheet.getRange(row, 1, 1, sheet.getLastColumn()).getValues()[0] };
}

function colOf(columns, key) {
  for (let i = 0; i < columns.length; i++) if (columns[i][0] === key) return i + 1;
  throw new Error('Unknown column ' + key);
}

function withLock(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { fn(); } finally { lock.releaseLock(); }
}

function notify(row) {
  const name = (row.first_name + ' ' + row.surname).trim() || 'New lead';
  const lines = COLUMNS
    .filter(function (c) { return row[c[0]] !== '' && c[0].indexOf('utm_') !== 0 && ['path', 'session', 'next_step'].indexOf(c[0]) < 0; })
    .map(function (c) { return c[1] + ': ' + row[c[0]]; });
  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    replyTo: row.email,
    subject: 'New funnel lead: ' + name + ' (' + (row.goal || 'no goal') + ')',
    body: lines.join('\n') + '\n\nFull details are in the Leads sheet.',
  });
}

// Trim, cap length, and stop text being read as a spreadsheet formula.
function clean(v, max) {
  if (v === undefined || v === null) return '';
  let s = String(v).trim().slice(0, max || 300);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return s;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

// Run this once from the editor to check the sheet and email alert work.
function testSubmission() {
  const fake = {
    postData: { contents: JSON.stringify({
      first_name: 'Test', surname: 'Lead', email: 'test@example.com', phone: '0400 000 000',
      contact_pref: 'Text', goal: 'Buy my first home', timeline: '3-6 Months', deposit: '$30,000 to $50,000',
      income: '$70,000 - $120,000', employment: 'Full-time / Part-time', debts: 'HECS / HELP',
      property_type: 'House', budget: '$600,000 - $900,000', consent: true, consent_version: 'test',
      elapsed_ms: 60000, path: 'test', type: 'lead', session: 'test-session' }) },
  };
  console.log(doPost(fake).getContent());
}
