# Funnel setup: Google Sheet + email alerts

The funnel page lives at `anarchyfinance.com.au/start/`. When someone finishes it, the page sends their answers to a small Google Apps Script. The script saves the lead in a Google Sheet in your account and emails you an alert.

The sheet gets two tabs:

- **Leads**: everyone who reached the email page. A row starts with name and email, and fills in phone and text/call on the last page. Your alert email goes out once they add their phone. Rows still marked "Left before giving phone" are people you can follow up by email. The **Next step** column shows whether they booked a call or asked you to contact them. If they ask to be contacted, you also get a "Please contact" email.
- **Contact enquiries**: the main website's Contact form. Each one also emails you.
- **Checklist downloads**: people who asked for the First Home Buyer Checklist, with their marketing consent. The script emails them the PDF and sends you a short alert.
- **Calculator leads**: people who asked for their borrowing calculator results. The script emails them a PDF snapshot and sends you a short alert.
- **Drop-offs**: one row per visitor, updated after every step, showing how far they got and what they answered. It can include their first name and money answers (income, deposit, debts), but never their email or phone number, so treat it as private too. Rows marked **Completed** became leads. This takes about 10 minutes, once.

## 1. Create the sheet and script

1. Sign in to Google as the business account (nic@anarchyfinance.com.au).
2. Create a new Google Sheet, for example **Anarchy Finance – Funnel Leads**. Keep it private: under **Share**, general access must say **Restricted**.
3. In the sheet, open **Extensions → Apps Script**.
4. Delete the sample code, paste everything from `Code.gs` in this folder, and click **Save**.
5. Check `NOTIFY_EMAIL` near the top is the inbox you want alerts in.
6. Upload the First Home Buyer Checklist PDF to Google Drive, open it, choose **Share → Copy link**, and paste the long ID between `/d/` and `/view` into `CHECKLIST_FILE_ID`. Until you do this, checklist requests are saved and you're emailed to send the PDF yourself.

## 2. Test it

1. In the Apps Script editor, pick `testSubmission` from the function list and click **Run**.
2. Google asks for permission the first time. Click **Review permissions**, choose your account, then **Advanced → Go to (project name)** and **Allow**. The script asks for access to this sheet, to send email as you, and to read Drive (only to attach the checklist PDF).
3. You should see a new **Leads** tab with a test row for "Test Lead", and get a "New lead" email at `NOTIFY_EMAIL` (check spam if it isn't in your inbox). Delete the test row.

## 3. Publish it as a web app

1. Click **Deploy → New deployment**. Under **Select type**, choose **Web app**.
2. Set **Execute as: Me** and **Who has access: Anyone**. ("Anyone" lets the website send to it. It can only add rows. Nobody can read the sheet through it.)
3. Click **Deploy** and copy the **Web app URL** (it ends in `/exec`).
4. Send that URL to Claude. The funnel and the website's Contact and Checklist forms all use this one URL.

If you change `Code.gs` later, use **Deploy → Manage deployments → Edit → Version: New version** so the URL stays the same.

### Updating an earlier copy of the script

1. In your current script, copy the line that starts `const CHECKLIST_FILE_ID`. The copy in this folder has it blank.
2. Replace everything with the new `Code.gs`, then paste your own `CHECKLIST_FILE_ID` line back over the blank one. Check `NOTIFY_EMAIL` too. Click **Save**.
3. Click **Deploy → Manage deployments → Edit → Version: New version → Deploy**.

New columns are added to the right of each tab the next time a form is sent. Rows already there don't move, and a column you added yourself at the end is shifted along, not written over. Don't rename the script's own headings.

## 4. Point the website at the new funnel

The main website's "Get started" buttons currently go to `start.anarchyfinance.com.au` (Tally). Once the new funnel is tested, they change to `https://anarchyfinance.com.au/start/`. Keep Tally live until then.

## Tracking flyers, socials and YouTube

Add a `utm_source` to each link so the sheet shows where every lead and drop-off came from, for example:

- Flyer QR code: `https://anarchyfinance.com.au/start/?utm_source=flyer&utm_campaign=gosford-jan`
- Instagram bio: `https://anarchyfinance.com.au/start/?utm_source=instagram`
- YouTube description: `https://anarchyfinance.com.au/start/?utm_source=youtube&utm_content=video-name`

## Testing the page without sending anything

Add `?test=1` to the address, for example `https://anarchyfinance.com.au/start/?test=1`. Nothing is sent to the sheet.

## Keep the data safe

- Turn on 2-Step Verification for the Google account that owns the sheet. Anyone who gets into that account can read every lead.
- Share the sheet only with named people who need it, never by link.
- The web app only accepts submissions. It has no way to read leads back out.
- The script limits the emails it sends to visitors: 3 per address in a 6 hour window, and `MAX_EMAILS_PER_HOUR` overall. This stops strangers using the forms to send mail from your account. Leads are still saved, and you are told when a PDF wasn't sent.

## Privacy notes

- Leads are stored only in your Google account. Keep sharing on the sheet limited to people who need it.
- The consent wording version is saved with each lead, so you can show what someone agreed to.
- Delete leads you no longer need, in line with your privacy policy.
- Spam protection: a hidden field that only bots fill in, a minimum completion time, and duplicate filtering.
