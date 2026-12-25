# Connecting n8n in stages

The frontend has one integration point in **assets/js/connection.js**. It sends a JSON POST to the exact HTTPS URL configured in **assets/js/config.js**. No automatic URL suffix is added. Use an n8n Webhook with a Switch on `$json.body.action`, then respond with one JSON object. The request body is under `$json.body.payload`. A gateway in front of n8n can handle the browser session and CORS.

## 1. Event and connection check

Use your own public production webhook URL. Keep the other settings in config.js.

```js
export const mode = 'n8n'
export const webhookUrl = 'https://api.example.org/webhook/makarapa-vip'
```

Keep tokens, service account keys, private webhook signing keys and database connections in server-side credentials. Do not put them in URLs, JavaScript or GitHub. A webhook URL containing a secret cannot be used directly as the browser endpoint. Treat all client data as untrusted.

The first request is the following JSON.

```json
{"version":1,"action":"session","staff":false,"payload":{}}
```

Start with a Respond to Webhook node returning this body. All access is initially closed. Do not accept credentials until the secure sign-in workflow is tested.

```json
{
  "signed": false,
  "challenge": true,
  "capabilities": {
    "guestAccess": false,
    "staffAccess": false,
    "ordering": false,
    "staffChanges": false
  },
  "event": {
    "anniversary": "8th Anniversary",
    "theme": "Colour Ya Manyora",
    "date": "2026-12-28",
    "venue": "Uniq Shisanyama",
    "location": "Ga-Nchabeleng, Limpopo",
    "support": "+27 76 082 1644",
    "whatsapp": false,
    "phase": "preorders",
    "preorders": "closed",
    "service": "closed",
    "strict": false
  }
}
```

Use HTTP 200 with Content-Type application/json and Cache-Control no-store. Return the object directly. A default workflow acknowledgement or array is insufficient. On error use an appropriate 4xx or 5xx with a safe message such as `{"error":"Ordering is paused."}`. A missing capability means disabled. The workflow must enforce its own permissions, checks and pause states on every call.

## 2. Sign-in and read-only access

Build the server-side session, identity checks and data reads together, then enable guestAccess or staffAccess separately. Each request uses the same envelope with version 1, action, staff and payload. The staff boolean selects the intended interface and never proves a role.

| Action | Request payload | Expected result |
| --- | --- | --- |
| session | Empty object | Event and capabilities as above. For a verified session return signed true, a random session-bound csrf string, and staff details for staff sessions |
| login, guest | name, code | An opaque challenge string in the challenge field. Send the one-time code only to the previously verified owner contact |
| verify | challenge, otp | Set guest session cookie and return ok true |
| login, staff | name, code, otp | Verify password and MFA. Set a separate staff session cookie and return ok true |
| logout | Empty object | Invalidate the matching session, clear its cookie and return ok true |
| state | Empty object | The authenticated owner's user, event, products, basket, orders and ledger |
| dashboard | page | The authenticated staff member's permitted data for that section |

For staff, return `staff` with id, name, role and a nonempty sections array. Supported section names are overview, accounts, packages, menu, orders, preparation, inventory, procurement, reports and settings. Only return permitted sections. Use consistent data types, integer IDs and quantities, strings for padded table numbers, integer cents for money, ISO UTC timestamps and JSON booleans for capabilities.

For a working example of the shape of guest and staff data, read the state and dashboard functions in assets/js/preview.js. They are fictional UI fixtures. Live state must come from the backend, scoped to the authenticated owner. No guest should receive other owners' records. Exclude secrets, contacts and internal staff information from guest responses. All balances and history must be authoritative on the backend.

## 3. Staff updates and spending

- **manage** carries a nested payload.action. Route by the outer action first. Staff actions include owner, adjust, import, codes, package, product, stock, event, staff, progress and service. Return ok true and, when applicable, rows for CSV preview, issued for one-time code delivery or account for staff enrolment. Enable staffChanges only after authorisation, validation, duplicate checks, audit and transactional reversals are implemented.
- **basket** receives product, qty, version, price and refresh. Check ownership and version, validate the current price and availability, then return the updated user and basket. A draft never debits an account.
- **approval** receives version, available, key and lines. Each line is an array of product ID, quantity, unit price in cents, product name, unit and alcohol-free flag. Bind a fresh, expiring challenge to the session and exact server-verified order. Deliver the full deduction and a single-use code only to the trusted destination. Return a challenge string.
- **submit** receives the same order plus challenge and otp. Reply with a positive integer id only after committing. The key is the idempotency key. Enforce ordering windows, service, age checks, owner, stock, current prices, quantities and balance. A stale quote should return HTTP 409.
- **lookup** receives key. Return the committed id, or `{"id":null,"final":true}` only when you know the order did not commit and will not commit later. While unresolved, return HTTP 503 for retry. Support lookup even if ordering is subsequently paused.
- Use a transactional datastore behind n8n. Perform order creation, price snapshots, balance debit, reservation, timeline and approval consumption in a single database transaction, for example a PostgreSQL stored procedure. Use a unique owner and key pair for idempotency. Handle cancellation and stock release in one transaction with a unique reversal. Independent workflow nodes alone do not guarantee atomicity.
- Keep ordering disabled until the complete approval, submission and recovery path has passed a concurrency and failure rehearsal. Event phase is preorders or service. Each phase accepts open, paused or closed. Event-day service always checks strict stock. Preserve receipts after closure.

## Browser and security requirements

- Serve the webhook over HTTPS. The browser sends credentials, Content-Type application/json, X-VIP 1, and X-CSRF when available. Accept OPTIONS preflight and POST. Allow the exact frontend Origin and credentials, include Vary Origin, and allow these three headers. Return CORS headers on error responses too. Validate Origin and CSRF server-side. Do not redirect preflights or POSTs.
- Set host-only Secure HttpOnly session cookies with expiry and revocation. For production prefer a dedicated custom Pages domain and a same-site API subdomain. GitHub's default github.io domain and an unrelated n8n domain are cross-site. SameSite=None with Secure is required there, and some browsers will still block cookies. Test in target browsers or put the frontend and API on the same site.
- Use a trusted gateway if the n8n host cannot enforce these headers, session controls or rate limits. Disable storage of sensitive execution data and redact codes, cookies, passwords and contact data from logs and workflow exports. Keep WhatsApp disabled until confirmed. Test recovery, role boundaries, reconciliation, session expiry and backups before serving guests.
