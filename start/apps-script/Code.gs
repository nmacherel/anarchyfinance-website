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

// Most emails the script will send to visitors (checklist and calculator PDFs) in an hour.
const MAX_EMAILS_PER_HOUR = 30;

const TRACKING_COLUMNS = [
  ['utm_source', 'utm_source'],
  ['utm_medium', 'utm_medium'],
  ['utm_campaign', 'utm_campaign'],
  ['src', 'src'],
  ['page', 'Page'],
  ['referrer', 'Referrer'],
];

// Ad details, added at the end of every tab so rows already in the sheet stay lined up.
const AD_COLUMNS = [
  ['utm_term', 'utm_term'],
  ['utm_content', 'utm_content'],
  ['gclid', 'gclid'],
  ['gbraid', 'gbraid'],
  ['wbraid', 'wbraid'],
  ['fbclid', 'fbclid'],
  ['landing_page', 'Landing page'],
];
// The click IDs are long codes for matching ads, so they stay in the sheet and out of alert emails.
const NOT_IN_ALERTS = ['path', 'session', 'next_step', 'gclid', 'gbraid', 'wbraid', 'fbclid'];

const CONTACT_COLUMNS = [
  ['received_at', 'Received'],
  ['topic', 'Topic'],
  ['first_name', 'First name'],
  ['surname', 'Surname'],
  ['email', 'Email'],
  ['phone', 'Phone'],
  ['best_time', 'Best time to call'],
  ['message', 'Message'],
].concat(TRACKING_COLUMNS, AD_COLUMNS);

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
  ['repayment', 'Monthly repayment'],
  ['total_loan', 'Total loan'],
  ['lvr', 'LVR %'],
].concat(TRACKING_COLUMNS, AD_COLUMNS);

const CHECKLIST_COLUMNS = [
  ['received_at', 'Received'],
  ['first_name', 'First name'],
  ['email', 'Email'],
  ['phone', 'Phone'],
  ['marketing_consent', 'Marketing consent'],
  ['sent', 'Checklist emailed'],
].concat(TRACKING_COLUMNS, AD_COLUMNS);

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
  ['gbraid', 'gbraid'],
  ['wbraid', 'wbraid'],
  ['landing_page', 'Landing page'],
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
].concat(AD_COLUMNS);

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
// Lets someone try again straight away after an email to them failed.
function forgetSeen(prefix, email) {
  CacheService.getScriptCache().remove(prefix + Utilities.base64EncodeWebSafe(email.toLowerCase()));
}

// The checklist and calculator forms email whatever address is typed in, so without limits a
// stranger could use them to send mail from your account. Allows 3 emails per address in a
// 6 hour window and MAX_EMAILS_PER_HOUR overall. Leads are still saved when a limit is reached.
function canEmailVisitor(email) {
  let ok = false;
  withLock(function () {
    const cache = CacheService.getScriptCache();
    const hourKey = 'sent_hour_' + Math.floor(Date.now() / 3600000);
    const toKey = 'sent_to_' + Utilities.base64EncodeWebSafe(email.toLowerCase());
    const hour = Number(cache.get(hourKey)) || 0;
    const to = Number(cache.get(toKey)) || 0;
    if (hour >= MAX_EMAILS_PER_HOUR || to >= 3) return;
    cache.put(hourKey, String(hour + 1), 3600);
    cache.put(toKey, String(to + 1), 21600);
    ok = true;
  });
  return ok;
}

// First name for emails sent to visitors. Anything that isn't a plain name (a link, a sentence,
// numbers) is dropped, so nobody can put their own message in an email from your account.
function safeName(v) {
  const s = String(v === undefined || v === null ? '' : v).trim();
  return /^[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F'\u2019 \-]{0,29}$/.test(s) && s.split(/\s+/).length <= 3 ? s : '';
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
    body: CONTACT_COLUMNS.map(function (c, i) { return row[i] === '' || NOT_IN_ALERTS.indexOf(c[0]) >= 0 ? null : c[1] + ': ' + row[i]; }).filter(Boolean).join('\n'),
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
  const marketing = d.marketing_consent === true ? 'Yes' : 'No';
  let sent = 'No';

  // Save first, so the lead is kept even if an email fails.
  const row = toRow(CHECKLIST_COLUMNS, d, { received_at: new Date(), marketing_consent: marketing, sent: sent });
  let rowNumber = 0;
  withLock(function () {
    const sheet = getSheet(CHECKLIST_SHEET_NAME, CHECKLIST_COLUMNS);
    sheet.appendRow(row);
    rowNumber = sheet.getLastRow();
  });

  let problem = '';
  if (!CHECKLIST_FILE_ID) problem = 'CHECKLIST_FILE_ID is not set in the script';
  else if (!canEmailVisitor(email)) problem = 'The limit on emails to visitors was reached';
  else {
    try {
      MailApp.sendEmail({
        to: email,
        replyTo: NOTIFY_EMAIL,
        name: 'Anarchy Finance',
        subject: 'Your First Home Buyer Checklist',
        body: 'Hi ' + (safeName(d.first_name) || 'there') + ',\n\nThanks for downloading the First Home Buyer Checklist. It\'s attached to this email.\n\n'
          + 'If you\'d like to talk through where you\'re at, just reply to this email or book a time at https://anarchyfinance.com.au/start/\n\n'
          + 'Nic\nAnarchy Finance',
        attachments: [DriveApp.getFileById(CHECKLIST_FILE_ID).getBlob()],
      });
      sent = 'Yes';
      getSheet(CHECKLIST_SHEET_NAME, CHECKLIST_COLUMNS).getRange(rowNumber, colOf(CHECKLIST_COLUMNS, 'sent')).setValue(sent);
    } catch (err) {
      console.error(err);
      problem = 'The email could not be sent';
    }
  }
  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    subject: 'Checklist download: ' + (first || email),
    body: 'Name: ' + first + '\nEmail: ' + email + (phone ? '\nPhone: ' + phone : '') + '\nMarketing consent: ' + marketing + '\nChecklist emailed: ' + sent
      + (sent === 'No' ? '\n\n' + problem + ', so the PDF was not sent. Please check the address looks genuine, then send it yourself.' : ''),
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
    first_name: safeName(d.first_name),
    borrowing: num(d.borrowing), range_low: num(d.range_low), range_high: num(d.range_high),
    price: num(d.price), rate: num(d.rate), applicants: num(d.applicants), dependants: num(d.dependants),
    savings: num(d.savings),
    term: num(d.term), repayment: num(d.repayment), assess_rate: num(d.assess_rate), comparison_rate: num(d.comparison_rate),
    stamp_duty: num(d.stamp_duty), lmi: num(d.lmi), total_loan: num(d.total_loan), lvr: num(d.lvr),
    net_monthly: num(d.net_monthly), living_monthly: num(d.living_monthly), commitments_monthly: num(d.commitments_monthly),
    test_repayment: num(d.test_repayment), repay_up_0_5: num(d.repay_up_0_5), repay_up_1: num(d.repay_up_1), repay_up_2: num(d.repay_up_2),
    first_home_buyer: d.first_home_buyer === true ? 'Yes' : 'No',
    purpose: d.purpose === 'Invest' ? 'Invest' : 'Live in',
  };
  if (f.borrowing === '') return reply({ ok: false, error: 'invalid_figures' });

  // Save first, so the lead is kept even if an email fails.
  const row = toRow(CALCULATOR_COLUMNS, d, {
    received_at: new Date(), email: email,
    marketing_consent: d.marketing_consent === true ? 'Yes' : 'No',
    borrowing: f.borrowing, range_low: f.range_low, range_high: f.range_high, price: f.price, rate: f.rate,
    applicants: f.applicants, dependants: f.dependants, first_home_buyer: f.first_home_buyer,
    purpose: f.purpose, savings: f.savings, repayment: f.repayment, total_loan: f.total_loan, lvr: f.lvr,
  });
  withLock(function () { getSheet(CALCULATOR_SHEET_NAME, CALCULATOR_COLUMNS).appendRow(row); });

  let problem = canEmailVisitor(email) ? '' : 'email_limit';
  if (!problem) try {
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
  } catch (err) {
    console.error(err);
    problem = 'email_failed';
  }
  if (problem) forgetSeen('calc_', email);

  const name = clean(d.first_name, 60);
  MailApp.sendEmail({
    to: NOTIFY_EMAIL,
    replyTo: email,
    subject: 'Calculator lead: ' + (name || email) + ' (' + money(f.borrowing) + ')',
    body: 'Name: ' + name + '\nEmail: ' + email + '\nPDF emailed: ' + (problem ? 'No' : 'Yes') + '\nBorrowing: ' + money(f.borrowing)
      + '\nPrice: ' + money(f.price) + '\nFirst home buyer: ' + f.first_home_buyer + '\nPurpose: ' + f.purpose
      + '\nMarketing consent: ' + (d.marketing_consent === true ? 'Yes' : 'No') + '\n\nFull details are in the Calculator leads tab.',
  });
  // When ok is false the page offers the PDF as a download instead.
  return reply(problem ? { ok: false, error: problem } : { ok: true });
}

function money(n) {
  return n === '' ? '-' : '$' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function calculatorPdf(f) {
  const esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const has = function (v) { return v !== '' && v !== undefined; };
  const pct = function (v) { return has(v) ? (Math.round(v * 100) / 100) + '%' : ''; };
  const pm = function (v) { return has(v) ? money(v) + ' / month' : ''; };
  // A table of [label, value] rows; rows with no value are left out, and an empty table is dropped.
  const table = function (title, rows, intro, after) {
    rows = rows.filter(function (r) { return r[1] !== '' && r[1] !== '-'; });
    if (!rows.length) return '';
    return '<h2>' + title + '</h2>' + (intro ? '<p class="m">' + intro + '</p>' : '')
      + '<table>' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td class="v">' + esc(r[1]) + '</td></tr>'; }).join('') + '</table>'
      + (after ? '<p class="m s">' + after + '</p>' : '');
  };
  const term = has(f.term) ? f.term + ' years' : '';
  // Use the page's test-rate repayment if sent, otherwise work it out here.
  const testRepay = has(f.test_repayment) ? f.test_repayment
    : has(f.assess_rate) ? repayAt(has(f.total_loan) ? f.total_loan : f.borrowing, f.assess_rate, f.term || 30) : '';
  const leftOver = has(f.net_monthly) && has(f.living_monthly) && has(f.commitments_monthly) && testRepay !== ''
    ? f.net_monthly - f.living_monthly - f.commitments_monthly - testRepay : '';
  const css = 'body{font-family:Arial,sans-serif;color:#232F24;padding:28px;font-size:13px}h2{font-size:16px;margin:26px 0 8px}'
    + 'table{width:100%;border-collapse:collapse}td{padding:6px 8px;border-bottom:1px solid #E4DFD3}td.v{text-align:right;font-weight:bold}'
    + '.m{color:#4d564e}.s{font-size:11px}.hero{background:#F1EFE7;border-radius:10px;padding:20px;margin:18px 0}';

  const html = '<html><head><style>' + css + '</style></head><body>'
    + '<div style="font-size:20px;font-weight:bold;letter-spacing:2px">ANARCHY FINANCE</div>'
    + '<div class="m">Borrowing power snapshot · ' + Utilities.formatDate(new Date(), 'Australia/Sydney', 'd MMMM yyyy')
    + (f.first_name ? ' · Prepared for ' + esc(f.first_name) : '') + '</div>'
    + '<div class="hero"><div class="m">You could borrow around</div><div style="font-size:34px;font-weight:bold">' + money(f.borrowing) + '</div>'
    + (has(f.range_low) && has(f.range_high) ? '<div class="m">Across our panel this usually sits between ' + money(f.range_low) + ' and ' + money(f.range_high) + '.</div>' : '')
    + '</div>'
    + table('The headline numbers', [
        ['Estimated borrowing power', money(f.borrowing)],
        ['Repayments' + (has(f.rate) ? ' at ' + pct(f.rate) : '') + (term ? ' over ' + term : ''), pm(f.repayment)],
        ['Rate lenders test you at', pct(f.assess_rate)],
        ['Comparison rate* ($150,000 over 25 years)', pct(f.comparison_rate)],
      ])
    + table('Your property budget', [
        ['Purchase price', has(f.price) ? money(f.price) : ''],
        ['Stamp duty' + (f.first_home_buyer === 'Yes' ? ' (first home buyer)' : ''), has(f.stamp_duty) ? money(f.stamp_duty) : ''],
        ['Your savings', has(f.savings) ? money(f.savings) : ''],
        ['Lenders mortgage insurance', has(f.lmi) ? money(f.lmi) : ''],
        ['Total loan', has(f.total_loan) ? money(f.total_loan) : ''],
        ['Loan to value ratio', pct(f.lvr)],
      ])
    + table('How a lender sees your month', [
        ['Take-home pay (after tax)', has(f.net_monthly) ? money(f.net_monthly) : ''],
        ['Living costs', has(f.living_monthly) ? '-' + money(f.living_monthly) : ''],
        ['Existing debts, cards and HECS/HELP', has(f.commitments_monthly) ? '-' + money(f.commitments_monthly) : ''],
        ['New loan at the test rate', testRepay !== '' ? '-' + money(testRepay) : ''],
        ['Left over', leftOver !== '' ? (leftOver < 0 ? '-' + money(-leftOver) : money(leftOver)) : ''],
      ], has(f.assess_rate) ? 'Lenders test the new loan at a higher rate than you\'ll pay, to check you could cope if rates rise. This is your month at the test rate of ' + pct(f.assess_rate) + '.' : '')
    + table('If rates rise', [
        ['Today' + (has(f.rate) ? ' (' + pct(f.rate) + ')' : ''), pm(f.repayment)],
        ['Up 0.5%' + (has(f.rate) ? ' (to ' + pct(f.rate + 0.5) + ')' : ''), pm(f.repay_up_0_5)],
        ['Up 1.0%' + (has(f.rate) ? ' (to ' + pct(f.rate + 1) + ')' : ''), pm(f.repay_up_1)],
        ['Up 2.0%' + (has(f.rate) ? ' (to ' + pct(f.rate + 2) + ')' : ''), pm(f.repay_up_2)],
      ])
    + table('What you told us', [
        ['Applicants', has(f.applicants) ? String(f.applicants) : ''],
        ['Dependants', has(f.dependants) ? String(f.dependants) : ''],
        ['Buying to', f.purpose],
        ['First home buyer', f.first_home_buyer],
      ])
    + '<h2>Your next steps</h2><ol>'
    + '<li>Have a free chat with us. We\'ll check your numbers against the lenders on our panel, not just one bank\'s rules.</li>'
    + '<li>Gather your documents: two recent payslips (or two years of tax returns if you\'re self-employed), three months of bank and savings statements, statements for any cards or loans, and photo ID.</li>'
    + '<li>Get pre-approval, so you know your real budget before you make an offer.</li></ol>'
    + '<p>Book a time at <b>anarchyfinance.com.au/start</b> or just reply to this email. No obligation and no hard sell.</p>'
    + '<h2>Important information</h2>'
    + '<p class="m s">This is an estimate only, not a quote, pre-approval or credit advice. It is based on the figures you entered and general assumptions, '
    + 'and doesn\'t take your full objectives, financial situation or needs into account. Your actual borrowing power depends on your full financial situation '
    + 'and each lender\'s credit policy when you apply.</p>'
    + (has(f.comparison_rate) ? '<p class="m s">*Comparison rate is calculated on a secured loan of $150,000 over 25 years and assumes a $600 establishment fee, a $395 annual fee and a $350 discharge fee. '
      + 'WARNING: This comparison rate is true only for the examples given and may not include all fees and charges. Different terms, fees or other loan amounts might result in a different comparison rate.</p>' : '')
    + '<p class="m s">Anarchy Finance is a Credit Representative (566410) authorised under Australian Credit Licence 389328. ABN 74684223309.</p>'
    + '</body></html>';
  return Utilities.newBlob(html, 'text/html', 'snapshot.html').getAs('application/pdf').setName('Anarchy Finance borrowing power.pdf');
}

// Monthly principal and interest repayment.
function repayAt(principal, ratePct, years) {
  const r = ratePct / 100 / 12, n = years * 12;
  return r ? principal * r / (1 - Math.pow(1 + r, -n)) : principal / n;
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
    return sheet;
  }
  // When this script gains columns, add their headings to a tab that already has rows. If you've
  // added your own column to the right, it is moved along rather than written over.
  if (sheet.getMaxColumns() < columns.length) sheet.insertColumnsAfter(sheet.getMaxColumns(), columns.length - sheet.getMaxColumns());
  const have = sheet.getRange(1, 1, 1, columns.length).getValues()[0];
  let from = 0;
  while (from < columns.length && have[from] === columns[from][1]) from++;
  const missing = columns.slice(from).map(function (c) { return c[1]; });
  // Only when every earlier heading matches, so a renamed heading never moves anything.
  if (missing.length && from >= columns.length - AD_COLUMNS.length) {
    if (have[from] !== '') sheet.insertColumnsBefore(from + 1, missing.length);
    sheet.getRange(1, from + 1, 1, missing.length).setValues([missing]).setFontWeight('bold');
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
    .filter(function (c) { return row[c[0]] !== '' && c[0].indexOf('utm_') !== 0 && NOT_IN_ALERTS.indexOf(c[0]) < 0; })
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
  // The alert email is only sent once the phone number arrives, so send that step too.
  const phoneStep = {
    postData: { contents: JSON.stringify({
      type: 'lead_phone', session: 'test-session', phone: '0400 000 000', contact_pref: 'Text' }) },
  };
  console.log(doPost(phoneStep).getContent());
}
