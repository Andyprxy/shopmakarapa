import { mode, webhookUrl, publicEvent } from './config.js'

const fail = (message, status = 503) => {
  throw Object.assign(new Error(message), { status })
}
const inactive = () => ({ signed: false, challenge: true, event: publicEvent, capabilities: {} })
const sections = [
  'overview',
  'accounts',
  'packages',
  'menu',
  'orders',
  'preparation',
  'inventory',
  'procurement',
  'reports',
  'settings',
]

function webhook() {
  let u
  try {
    u = new URL(webhookUrl)
  } catch {
    fail('The portal is awaiting its secure connection.')
  }
  if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash)
    fail('The portal requires a public HTTPS webhook address.')
  return u
}
export async function request(action, staff, payload, session) {
  if (mode === 'preview') {
    const { simulate } = await import('./preview.js')
    return simulate(action, staff, payload)
  }
  if (mode !== 'n8n') {
    if (action === 'session') return inactive()
    fail('Access is closed.', 403)
  }
  const caps = session.capabilities ?? {}
  if (!['session', 'logout'].includes(action)) {
    if (caps[staff ? 'staffAccess' : 'guestAccess'] !== true) fail('Access is not open yet.', 403)
    if (['basket', 'approval', 'submit'].includes(action) && caps.ordering !== true)
      fail('Ordering is closed.', 403)
    if (action === 'manage' && caps.staffChanges !== true) fail('Staff changes are disabled.', 403)
    if (!['login', 'verify'].includes(action) && (!session.signed || !session.csrf))
      fail('Please sign in again.', 401)
  }
  if (action === 'submit' && (!payload.otp || !payload.challenge)) fail('Verify the order first.', 403)
  const res = await fetch(webhook(), {
    method: 'POST',
    credentials: 'include',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
    headers: { 'Content-Type': 'application/json', 'X-VIP': '1', 'X-CSRF': session.csrf || '' },
    body: JSON.stringify({ version: 1, action, staff, payload }),
    signal: AbortSignal.timeout(16000),
  })
  const data = await res.json().catch(() => null)
  if (!res.ok || data?.error)
    fail(
      typeof data?.error === 'string' ? data.error : 'Request unsuccessful. Please try again.',
      res.ok ? 400 : res.status,
    )
  if (!data || typeof data !== 'object' || Array.isArray(data))
    fail('The service returned an unexpected response.')
  if (action === 'session') {
    if (typeof data.signed !== 'boolean' || !data.event?.date) fail('The session service is not ready.')
    const capabilities = data.capabilities || {}
    if (data.signed) {
      if (!data.csrf || capabilities[staff ? 'staffAccess' : 'guestAccess'] !== true)
        fail('Account access is currently unavailable.')
      if (
        staff &&
        (!Array.isArray(data.staff?.sections) ||
          !data.staff.sections.length ||
          !data.staff.sections.every((s) => sections.includes(s)))
      )
        fail('Staff permissions are unavailable.')
    }
    return { ...data, capabilities, challenge: true }
  }
  if (action === 'state') {
    if (
      !data.user ||
      !data.event ||
      !['orders', 'products', 'basket', 'ledger'].every((k) => Array.isArray(data[k]))
    )
      fail('Your table is unavailable.')
    if (caps.ordering !== true) data.event = { ...data.event, preorders: 'closed', service: 'closed' }
  }
  if (
    (action === 'approval' || (action === 'login' && !staff)) &&
    (!data.challenge || typeof data.challenge !== 'string')
  )
    fail('Verification is unavailable.')
  if (
    (action === 'verify' ||
      (action === 'login' && staff) ||
      action === 'logout' ||
      action === 'manage') &&
    data.ok !== true
  )
    fail('The service did not confirm the update.')
  if (action === 'basket' && (!data.user || !Array.isArray(data.basket)))
    fail('The basket was not confirmed.')
  if (
    (action === 'submit' || action === 'lookup') &&
    !(Number.isSafeInteger(data.id) && data.id > 0) &&
    !(action === 'lookup' && data.id === null && data.final === true)
  )
    fail('Checking your order…')
  return data
}
