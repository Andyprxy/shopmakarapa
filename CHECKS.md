# Makarapa Day 2026 release checks

## Verified in the build environment

| Check | Result |
| --- | --- |
| Event menu | Reviewed the rendered one-page PDF. All 56 serving prices match the eight section price lists. All eight available shots are 25 ml. |
| Application | Node.js 24.22.3 passed nine automated tests, including event boundaries, prepaid credit, separate database connections, retries, refunds, one-time collection and access control. |
| Browsers | Chromium passed the guest and management walkthrough at 390 and 1440 pixels, including pack checks, wrong code rejection, staff ordering, credit return, CSV export and a seating-only guest. The HTTP static rehearsal also passed. |
| Workbook | Inspected all six sheets and checked saved formulas, styles and page settings. Recalculated a changed package, missing package, test order and zero balance, including a table allocation that overrides the package. Imported ten sanitised rows from the saved workbook layout. |
| Operations | Provisioned synthetic guests in a separate live-schema database, revoked a test code, issued its replacement and wrote an online SQLite backup. |
| Workflows | Three exports passed structural checks and imported into disposable n8n 2.23.4. The manual fixture returned accepted, duplicate and rejected. |
| Integration | Local runs of copies with manual triggers and loopback HTTP endpoints processed two synthetic orders, two provider responses and three spreadsheet ranges. The acknowledged jobs did not reappear. |

## Remaining site checks

The event has no live roster in this release. The private test preview simulates email. Production hosting, DNS, HTTPS, schedule publication, actual provider credentials, inbox delivery and a native Google Sheets write require the event operator’s accounts. A browser policy blocked direct file navigation during testing. Use the HTTP server described in the guide. The exported workbook was inspected programmatically and rendered in the build environment. Desktop Excel and Google Sheets were not used for final rendering.

Keep one live event database on persistent disk and give the shared desk password only to authorised staff. Test the real client network and devices, confirm the host clock and run a supervised pickup before opening guest access.
