# Shop Makarapa • VIP click and collect

The event is Monday 28 December 2026 at Uniq Shisanyama, Mabopo. All times are SAST. Guests use the drinks credit included with a prepaid reservation. Staff prepare orders at the VIP bar and check the emailed code at pickup. The table number identifies the reservation.

## Rehearse in five minutes

Use Node.js 24.16 or newer in the Node 24 line. The app has no npm package dependencies. From this folder, run the following command.

```sh
npm run dev
```

Open [Guest access](http://localhost:3000/) and [Management](http://localhost:3000/admin/) in separate browser tabs. The server starts a shared test database in `.private/test.sqlite`. Test orders survive restarts. The dropdown fills the code for any of the ten fictional guests or for the VIP desk. No email is sent. Keep this test server private.

1. Sign in as Thabo Mokoena with `VIP-A7K4`. VIP 001 starts with R21,500. The eight sample orders belong to other tables.
2. Add Moët & Chandon Brut Impérial and a 25 ml Don Julio Reposado shot. Review the R2,180 prepaid order and R19,320 remaining credit. Confirm age and submit.
3. Open **Preview email** on the receipt. Keep the order number and six-digit collection code handy.
4. Sign into management with `DESK-2026`. Open the order, start preparation, tick every item and mark ready. Reopen it, enter the guest’s collection code and verify age for alcohol. Confirm collection once.
5. Check **Product totals** and the VIP balance. Cancel another uncollected order with a reason to see its credit return. Seats without included credit can browse only.

The included Pages workflow publishes the static rehearsal only. It stores data in one browser and never calls production. A direct-file bundle is included for compatible browsers. For managed browsers that block local HTML, use the test server. Run `npm run build` after changing JavaScript to refresh that bundle. The Node server serves the modules directly.

## Packages and menu

| Code | Seats | Ticket paid | Prepaid drinks |
| --- | ---: | ---: | ---: |
| VIP6 | 6 | R25,000 | R21,500 |
| VIP10 | 10 | R50,000 | R44,500 |
| SEAT6 | 6 | R6,000 | R0 |
| SEAT10 | 10 | R10,000 | R0 |

These amounts follow the supplied seating screenshot. General admission and individual VIP tickets do not establish a prepaid table. Each row represents one owner and one balance. The service does not collect payment, extend credit or track stock.

The 56 orderable servings follow all eight sections on page 1 of the supplied 2026 VIP Bar Menu. Amounts are whole rand including VAT. Each flavour, 1.5 L option, priced shot and lime cordial serving has its own product ID. A dash on the price list means that no shot is offered. The silhouettes are illustrative. A plain **Bottle** indicates an unspecified volume. For reporting, Corona Cero, Ice Tropez and Valpre count as bottles. Mixers with no packaging specified count as individual servings. All quantities include confirmed, preparing, ready and collected orders. Cancelled orders remain visible for audit and contribute zero to product totals.

## Prepare the private roster

Use the enclosed `Makarapa-VIP.xlsx` workbook. Keep the working copy, exports, receipts and live access codes private. The workbook contains public test credentials only.

1. In **VIPs**, replace B7:E16 with the table number, full name, verified email and package. Use a different table number for every reservation. In column L (**Table credit**), enter the agreed prepaid amount for that table in whole rand. A blank uses the package default. An explicit 0 means no available credit. A custom amount takes priority over the package, including for a seating-only package. Review calculated credit in H and remaining credit in J. The guest’s gold bar tracks the remaining percentage after each order. Clear the entire **Test code** column below its heading and remove unused sample rows. To add more tables, extend the validation and formulas and expand the duplicate check. Check every row against **Rates**. The app validates package IDs against its own fixed rate card.
2. Save the VIPs sheet alone as UTF-8 CSV with a comma or semicolon separator. Keep row 6 headings. Alternatively, supply the columns shown below, keeping Test code empty. A roster with test email domains, old test codes, repeated table IDs or an unknown package will fail. Codes are generated with secure randomness during import.
3. Provision once on the live host with the command in the next section. Import uses guest fields and the optional Table credit amount. It never trusts calculated credit, used amounts or prices from the workbook. Editing this workbook after import does not change access or spending rights. Make roster corrections before opening the event.
4. Deliver each owner’s unique **MD-** code privately. Store the access file in a restricted, encrypted location. Never upload it to the shared reporting sheet. The credential in the database is a hash. A collection code proves possession of a particular order and cannot open the guest portal.

```csv
Table,Guest,Email,Package,Test code,Table credit
```

## Deploy the live application

Use one Node process on persistent local disk. The SQLite database uses synchronous transactions, write-ahead logging and unique order request keys. Concurrent guests share a single committed order history. A cancellation releases the credit once. Browser sessions use HTTPS-only, HTTP-only cookies. A VIP can view only their table. Staff see the order reference and must obtain the collection code from the guest.

1. Use a private server with Node 24, an unprivileged service account and a persistent directory. Install the project outside any static web root. Restrict its files to the service account. The examples assume `/srv/makarapa`, user `makarapa`, `/usr/bin/node` and an HTTPS reverse proxy. Check these paths on your host.
2. Copy `.env.example` to `.env` with mode 600. Set the external HTTPS origin without a trailing slash. The included CNAME and workflow URLs assume `https://makarapaday.shop`. If the hostname changes, update the proxy and all three application HTTP nodes in n8n. Use a verified Resend sender such as `Makarapa Day <vip@your-verified-domain>`. Generate two independent secrets locally with the command below, once per secret. Use one as the staff password and the other for n8n. Never put them in browser files.
3. The sample Caddyfile terminates HTTPS and overwrites X-Real-IP. Use `TRUST_PROXY=1` only with a trusted proxy that sets this header and prevents direct access. Keep the application bound to loopback. Keep the administration password in the staff password manager. Restrict the admin route at the proxy if needed. Staff share one desk identity. The audit log cannot distinguish individual staff.
4. As the service account, create the private directory and put the completed roster in it. Provision and start the application with the commands below. The import refuses an existing roster and will never overwrite an access export.

```sh
openssl rand -hex 32
```

```sh
mkdir -p -m 700 .private
npm run roster -- .private/roster.csv .private/access.csv
npm start
```

For supervised hosting, use `deploy/makarapa.service` in place of the foreground start command. Adapt `deploy/Caddyfile` to the actual domain and route DNS to the server. Check the TLS certificate and `GET /health` for a healthy response. GitHub Pages cannot host live orders. The web server must handle both the frontend and the API on the same origin.

The live database starts paused and empty. Before opening, verify both workflows and the roster. Choose **Enable orders** in management. The server also enforces 00:00 through 23:59:59 SAST on 28 December. Use the pause control to narrow service to bar hours. Existing pickups and histories stay accessible after ordering stops. A paused individual table keeps its history.

## Connect n8n

The three JSON files under `n8n/` target n8n 2.23.4 with JavaScript task runners. Import each separately. They are inactive and contain no credential bindings. Use the n8n credential manager. Keep execution payload logging disabled for private data. Restrict access to the workflow editor.

| File | Trigger | Nodes to configure |
| --- | --- | --- |
| 01-collection-email.json | Every 15 seconds | **Claim queued mail** and **Record acceptance** use HTTP Header Auth with header name `X-Event-Key` and the automation secret. **Send with Resend** uses HTTP Bearer Auth with the Resend API key. |
| 02-orders-to-sheets.json | Every 45 seconds | **Read event report** uses the same header credential. **Update report sheets** uses Google Sheets OAuth2 with editor access. Replace `REPLACE_WITH_SHEET_ID` in its URL with the spreadsheet ID. |
| 03-offline-check.json | Manual | No credentials. Execute to see accepted, duplicate and rejected outcomes without a network call. Keep inactive. |

### Mail

The application inserts the order and mail job in the same transaction. The first workflow claims up to 12 messages per poll, validates each payload and sends at most one every 600 ms per execution. Each receipt includes the reference, guest, table, pickup instructions, lines and prepaid amount. The ready message repeats the code. A cancellation sends the reason and returned credit. A queued earlier notification can be replaced by a newer state. Messages already accepted by a provider cannot be withdrawn. Always verify the current order at the desk.

For example, job `MD-0001-Confirmed` carries a short-lived lease and a Resend payload. A successful send returns a provider ID. The acknowledgement uses the job ID, lease and provider ID. Retries use the same provider idempotency key, beginning with `makarapa-2026-`. Failed requests remain queued and become eligible again after 90 seconds, with backoff capped at 30 minutes. After eight attempts or an elapsed retry window of 22 hours, the job needs attention. **Sent** indicates API acceptance. Monitor delivery and bounces with the provider. The app flags queued delays and failed jobs.

### Spreadsheet reporting

Convert a clean, private copy of the workbook to a native Google spreadsheet and retain the exact sheet names and headers. Share only with authorised operators and the connected account. For a report-only copy, remove roster names, emails and test codes, keeping table numbers, package IDs and Table credit values. Ensure Orders and Lines each have sufficient grid rows for the event, for example 10,006 and 30,006 respectively. The register calculates spending for up to 10,000 orders. Extend the formula ranges before exceeding that count.

The reporting workflow posts a RAW values batch to fixed ranges starting at **Orders!B7**, **Lines!B7** and **Products!B7**. It replaces the report for this one event without appending duplicate rows. Do not sort or manually insert rows into those output ranges. Use a new, clean workbook for any separate rehearsal or database. Blank orders and lines are omitted when the database has no orders. No private access codes, pickup codes, guest names or email addresses are transmitted by this report. The single request carries the entire report, so monitor request size and quota if volume grows. The SQLite record remains authoritative through an email or Sheets outage.

### Before opening

1. Run the offline workflow and confirm the three expected outcomes. Confirm both live workflows are bound to the correct credentials, verified domain and private spreadsheet.
2. Verify with a controlled mailbox and isolated sheet before admitting guests. Publish or activate only the mail and reporting workflows. Confirm the first test order, ready message, collection code and spreadsheet totals. A live order is possible only on the event date. For an isolated pre-event integration check use the local harness below. It uses an injected event date and synthetic services. Never seed rehearsal data into the event database.
3. At pickup, compare the email reference and table, confirm the packed items and enter the six-digit code. For alcohol check ID. Wait for **Collected** before releasing the order. A second handover is rejected. An unavailable order may be cancelled before collection and entered again with the available products.
4. If email is delayed, use the signed-in guest’s live receipt at the desk after verifying ownership. The same code and age checks still apply. If connectivity is lost, pause handovers until the server can verify them. After a submission timeout, check **My orders** and retry the unchanged review if needed. A changed basket is a new request.
5. At closing, pause orders, finish pickups, clear the mail queue and compare net totals in Orders, Lines and Products. Save a protected backup. Disable both schedules after the final sync. Remove temporary exports and retire credentials under your retention policy.

## Operator commands

Run from the project root with the live environment. Restrict shell access. Use a new path for each backup and replacement code export.

```sh
npm run ops -- status
npm run ops -- backup .private/closing.sqlite
npm run ops -- rotate 001 .private/replacement-001.csv
```

Rotation revokes the guest’s old code and sessions while preserving orders. Backups use the SQLite online backup API. Save an encrypted copy off-host. To restore, stop the app, preserve the current database and WAL files separately, verify the backup and point DB_FILE to a restored copy in a fresh location. Reconcile any later orders and provider events before resuming.

If a send timed out, inspect the provider’s log and job ID before retrying. Once verified unsent, retry a failed job within the original 22-hour window using `npm run ops -- retry MD-0001-Confirmed --verified-unsent` with its actual ID. Do not retry an accepted message.

## Verification and maintenance

- `npm test` checks the complete price vectors, packages, event cutoff, duplicate and over-budget orders, cancellations, pickup, mail retry, import, access boundaries and static demo references.
- `python tests/walkthrough.py` uses Python Playwright with Chromium, two isolated Node databases and a temporary static server. It exercises guest and management paths at 390 and 1440 pixels. Use `--file` only where the browser permits file navigation.
- `npm run test:n8n` requires a disposable n8n 2.23.4 CLI on PATH with no live credentials or database environment variables. It imports temporary copies with manual triggers and loopback test endpoints, exercises two messages, checks acknowledgements and verifies the three report ranges. It creates a temporary user folder. Do not run against a production instance.
- The provided JSON files were structurally checked and imported into isolated n8n. The offline fixture was executed. Both integration paths were executed using local stand-ins. Live OAuth, actual inbox delivery, public DNS and hosting are site-specific checks.
- Edit `assets/js/catalogue.js` for menu data, `assets/js/art.js` for original bottle profiles and `assets/js/config.js` for the event and packages. Keep product IDs stable. Run `node tools/workflows.mjs` only when regenerating the workflow templates from source. This recreates node IDs and overwrites local template edits. Never export live credential bindings into source control.

