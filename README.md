# Makarapa Day VIP · GitHub Pages

This is a self-contained static site. The default preview works immediately on GitHub Pages. There is no npm install, application server, database or API key to set up.

## Put it on GitHub

1. Extract Makarapa-Day-VIP-GitHub.zip. Create a repository on GitHub or use an empty one.
2. Use **Add file → Upload files** and upload the extracted contents. Commit to **main**. The repository homepage should list **index.html**, **assets**, **admin**, **vip**, **menu** and the other page folders together. Do not upload the ZIP itself or place everything inside another directory.
3. In **Settings → Pages → Build and deployment**, select **Deploy from a branch**, then **main** and **/ (root)**. Save.
4. Open the site URL shown in Pages. A project site typically looks like `https://USERNAME.github.io/REPOSITORY/`. The staff page is at `admin/` under that same URL.

If your upload tool hides dotfiles, the basic branch deployment still uses the HTML pages and assets. For an optional allowlisted deployment, include .github/workflows/pages.yml, select GitHub Actions as the Pages source and run **Publish VIP frontend** manually. This copies only the 21 page files and public assets. Choose one deployment method.

Keep only public files in this site repository. Anyone with site access can inspect the frontend, including the webhook address. Keep database records, real account data, credentials and private workflows elsewhere.

## Try both sides in one browser tab

1. Leave **VIP 001 · Thabo Mokoena** selected and choose **Open my table**. Its fictional balance is R29,000.
2. Add one Don Julio Reposado and one Martell Blue Swift. The basket is R4,500. The projected balance is R24,500.
3. Review and confirm the preview order. Record the receipt number.
4. Use **Help / Account → Staff preview → Open staff preview → Orders**. Mark the order Confirmed and then Preparing. Choose Guest preview to check the receipt in History.
5. Cancel the open order with a reason to restore the sample balance, or use Preparation to pack and deliver it. Use **Help / Account → Change sample table** to return to the selector. **Reset preview** restores the original examples.

Preview data is fictional and belongs to the current browser tab. It survives reloads, and no order or account information is sent anywhere. Other tabs and devices do not share updates. The 30 tables, 18 seeded orders and 149 sample products are illustrative. Owner registration, CSV imports, private code issuance, real verification and staff provisioning require the backend. Never enter real information in preview.

## Connecting n8n later

Edit **assets/js/config.js** in the repository. Leave mode set to **preview** to rehearse. Set it to **closed** for an event-only public page with contact details and no sign-in. When the backend is ready, set it to **n8n** and fill in **webhookUrl**. See [N8N.md](N8N.md) for the request format, required security controls and a staged rollout.

The connected version never falls back to fictional orders. All live capabilities start disabled. The earlier Node / SQLite project is a separate reference implementation and is not needed to host this site.

## Release checks

The static files were served locally at the root and under a simulated GitHub project prefix. Chromium checks covered guest and staff flows, all 21 page reloads, the R4,500 sample order and credit, reset, closed mode, and mocked n8n sign-in and failure responses. Mobile and desktop screenshots were inspected. Actual GitHub hosting, real n8n, live verification, third-party cookies and physical phones still require staging checks.

Use approved product images and final event artwork before launch. The existing product illustrations, monogram, generated event backdrop, units and prices are placeholders for sign-off. The bundled fonts carry their own licences.
