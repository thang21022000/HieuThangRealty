# Website → CRM

The existing CRM application is unchanged. `WebsiteIntake.gs` belongs in a separate Apps Script project with no CRM HTML interface. It reuses the existing CRM spreadsheet and accepts authenticated POST requests only. Do not publish the original CRM with wider access.

The private intake project URL, spreadsheet identifier, recipient address and deployment URL are configured outside this repository.

1. Run `setupWebsiteIntake` once and authorize Google Sheets and email access. It validates customer headers, adds the WebsiteIntake log, generates a shared secret and does not change existing customer records.
2. Deploy intake as a Web App executing as the owner, accepting Anyone. Only the authenticated POST handler can write; GET returns no data. Confirm this access before publishing.
3. Configure Cloudflare Pages production variables: `CRM_INTAKE_URL` (deployed /exec URL), `CRM_INTAKE_SECRET` (encrypted; copy from intake Script Properties), `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` (encrypted). Keep keys out of Git and the public dist directory.
4. Configure a Cloudflare Turnstile widget for the website hostname. The API requires a successful token with action `quote` and the current hostname; missing setup fails closed.
5. Push to main, verify deployment, submit one clearly labelled test lead with the owner's phone, check KhachHang/TuongTac/WebsiteIntake, and verify email status. Retain the labelled test unless the owner requests removal.

Only `/api/*` invokes Pages Functions. Static page and asset requests remain static.

New phone → new customer with status Mới and source Website. Existing phone → add an interaction without changing the original customer profile or follow-up. Repeated RequestID → return recorded status without another record/email. An email failure does not discard a saved lead. No automatic email retry is configured; failures are recorded as `failed` in WebsiteIntake.

The notification recipient is configured privately in Apps Script. No live test email has been sent during preparation.
