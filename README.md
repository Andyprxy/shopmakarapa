# Makarapa Day VIP

A static guest and staff demo for the 8th anniversary event. It includes 30 fictional VIP tables, 39 sample orders, 226 menu items and a shared stock count. Prices use South African rand. All activity takes place on **28 December 2026**. Order rows and status updates show only the time in 24-hour South African Standard Time (SAST).

The simulated clock starts at 19:41 after a day of sample orders. The first new order is recorded at 19:42 if no other action has advanced the clock. New orders, status changes, packing and stock adjustments advance it by one minute per action. Near midnight the steps get shorter to keep the entire demo on the 28th. Previously saved activity in the same browser is moved onto the event day automatically.

## Try the demo

Extract the ZIP. In the folder containing `index.html`, run the following with Python 3.

```sh
python3 -m http.server 3000 --bind 127.0.0.1
```

Visit [Guest access](http://127.0.0.1:3000/) and [Admin](http://127.0.0.1:3000/admin/) in two tabs of the same browser. No install, API key or staff password is required. A direct-file fallback is included for browsers that support local scripts and storage. Use the command above if local file access is restricted.

1. Choose **Thabo Mokoena · VIP 001** and enter any made-up, non-blank code. Codes are discarded. My Tab shows R29,000 available from a R49,000 allowance.
2. Choose **Browse drinks**. Add one Don Julio Reposado and one Martell Blue Swift. The basket is R4,500. The projected balance is R24,500.
3. Open **Basket → Review order**. Confirm once and return to **My Tab**. Open any order for an itemised receipt and timeline. The History page also shows balance activity.
4. In **Admin → Orders**, review the new order, confirm, start preparing, check the items, mark ready and verify age for alcohol before delivery. Alternatively, cancel before delivery and enter the reason to restore the tab and release the stock.
5. In **Tabs**, search for a name, VIP table or order reference. **History** shows that table’s receipts and the option to pause service. **Place order** opens a staff basket that leaves the guest’s draft intact. Staff orders appear on My Tab with the source **VIP desk**.
6. In **Inventory**, search for Olmeca Gold and add stock. Check the menu for the change from sold out to available. The CSV reflects the current filters. A six-pack counts as one unit.
7. **Overview** shows tab totals, cumulative spending from 10:00 to the current simulated event time, progress rings, open orders and stock alerts. The demo starts with event-day ordering open. The ordering control can also switch to pre-orders on the same day. Each has its own open, paused or closed setting. Existing orders and history remain accessible.

Use **Account → Change guest** to switch guests. VIP 002 starts fully used. VIP 030 starts unused. To start over, open **Need help? → Reset demo data** from the sign-in page. This clears the demo changes in this browser for this site.

## GitHub Pages

1. Upload the extracted contents to the repository root. Make sure `index.html`, `assets/`, `vip/` and `admin/` sit at the top level.
2. Go to **Settings → Pages → Build and deployment → Deploy from a branch**. Select **main** and **/(root)**, then save.
3. Open the resulting Pages link. The **Admin portal** link opens the desk. If your site uses `/REPOSITORY/`, its admin route is `/REPOSITORY/admin/`.

For a deployment containing only the pages and assets, select GitHub Actions as the Pages source instead and manually run **Publish VIP frontend** from the Actions tab. This alternative requires the included `.github/workflows/pages.yml`.

## Demo boundaries

- The app saves data in IndexedDB, scoped to one browser profile, site origin and project path. Multiple tabs share orders and stock. Another device, a private window or another hostname gets a separate demo.
- There is no identity verification, staff access control, external messaging, payment processing or live order service. Use fictional data only. A live event would need authenticated staff and owners, server-side authorisation and a shared transactional database.
- Allocation and package price are separate. Submitting an order debits the tab and reserves stock. Delivery reduces on-hand and reserved quantities together. Cancellations return the full amount once. Staff can add stock or correct the on-hand count down to the reserved amount.
- The white drawings are original approximations. Variants that use similar packaging share silhouettes. Sizes, pack counts, availability, event details and prices are demonstration data to check with the organiser before live use.

## Editing and checks

Edit event details in `assets/js/config.js`, products in `assets/js/catalogue.js`, silhouettes in `assets/js/art.js`, and the demo fixtures in `assets/js/preview.js`. After changing the fixtures or catalogue, reset the demo data. Keep any referenced fixture product names in sync. Font licences are included under `assets/fonts/`.

GitHub Pages loads the source modules. After editing JavaScript, run `node tools/build-local.mjs` to update the optional file-opening fallback.

With Node.js 20 or newer, run the model checks using `node --test tests/*.test.js`. With Python Playwright and Chromium available, run the browser walkthrough in a separate terminal while the local server is running.

```sh
python3 tests/walkthrough.py http://127.0.0.1:3000/
```

The walkthrough opens an isolated browser profile. It checks both guest and staff flows, inventory and receipt calculations, search, stock updates, reloading and route widths. It never contacts an external order service.
