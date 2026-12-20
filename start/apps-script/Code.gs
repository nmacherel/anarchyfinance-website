/**
 * Anarchy Finance funnel: receives submissions from anarchyfinance.com.au/start,
 * saves each one as a row in this Google Sheet, and emails a lead alert.
 *
 * Three kinds of message arrive from the page:
 *   progress  answers so far, sent after every step (never contact details) -> "Drop-offs" tab
 *   lead      the completed funnel with contact details and consent        -> "Leads" tab + email
 *   booking   whether they booked a call or asked to be contacted          -> updates their "Leads" row
 *
 * Setup steps are in SETUP.md next to this file.
 */

// Where lead alerts go. Change this if alerts should go to a different inbox.
const NOTIFY_EMAIL = 'nic@anarchyfinance.com.au';
const SHEET_NAME = 'Leads';
const PROGRESS_SHEET_NAME = 'Drop-offs';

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
    if (raw.length > 20000) return reply({ ok: false, error: 'too_large' });
    const d = JSON.parse(raw);
    const session = clean(d.session).slice(0, 64);

    if (d.type === 'progress') return saveProgress(d, session);
    if (d.type === 'booking') return saveBooking(d, session);

    // Spam checks: hidden honeypot field filled in, or the funnel finished impossibly fast.
    // Pretend it worked so bots get no signal.
    if (d.website || Number(d.elapsed_ms) < 4000) return reply({ ok: true });

    const email = clean(d.email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return reply({ ok: false, error: 'invalid_email' });
    if (d.consent !== true) return reply({ ok: false, error: 'no_consent' });

    // Ignore a repeat of the same email within 2 minutes (double clicks, retries).
    const cache = CacheService.getScriptCache();
    const dupKey = 'lead_' + Utilities.base64EncodeWebSafe(email.toLowerCase());
    if (cache.get(dupKey)) return reply({ ok: true });
    cache.put(dupKey, '1', 120);

    const row = {};
    COLUMNS.forEach(function (c) { row[c[0]] = clean(d[c[0]]); });
    row.received_at = new Date();
    row.consent = d.consent === true ? 'Yes' : 'No';
    row.next_step = 'Choosing a time';

    withLock(function () {
      getSheet(SHEET_NAME, COLUMNS).appendRow(COLUMNS.map(function (c) { return row[c[0]]; }));
      if (session) {
        const p = findRow(getSheet(PROGRESS_SHEET_NAME, PROGRESS_COLUMNS), session);
        if (p) p.sheet.getRange(p.row, colOf(PROGRESS_COLUMNS, 'status')).setValue('Completed');
      }
    });

    notify(row);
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
function clean(v) {
  if (v === undefined || v === null) return '';
  let s = String(v).trim().slice(0, 300);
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
