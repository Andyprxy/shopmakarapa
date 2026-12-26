import { event, packages, stages, money, escapeHTML as h } from './config.js'
import { byId } from './catalogue.js'
export function requireThat(test, msg = 'Invalid request.', status = 400) {
  if (!test) throw Object.assign(new Error(msg), { status })
}
export function service(enabled, now, preview = false) {
  return !preview && new Date(now + 7200000).toISOString().slice(0, 10) !== event.date
    ? 'Ordering is available on 28 December 2026 (SAST).'
    : enabled
      ? ''
      : 'Ordering is paused. Please check back shortly.'
}
export const balance = (table, orders) =>
  (table.credit ?? packages[table.plan].credit) -
  orders.filter((o) => o.table === table.table && o.status !== 'Cancelled').reduce((s, o) => s + o.total, 0)
export function getLines(cart) {
  requireThat(
    cart && typeof cart === 'object' && !Array.isArray(cart) && Object.keys(cart).length,
    'Your basket is empty.',
  )
  return Object.keys(cart)
    .sort()
    .map((id) => {
      const p = byId.get(id),
        qty = cart[id]
      requireThat(
        p && Number.isInteger(qty) && qty > 0 && qty <= 999,
        'Review the drinks and quantities in your basket.',
      )
      return { id, qty, name: p.name, unit: p.unit, price: p.price, alcohol: p.alcohol }
    })
}
export function place(table, orders, request, closed, now, ref, pin, by = 'VIP') {
  const { key, cart, adult } = request
  requireThat(typeof key === 'string' && /^[a-zA-Z0-9-]{16,64}$/.test(key))
  const lines = getLines(cart)
  const prior = orders.find((o) => o.table === table.table && o.key === key)
  if (prior) {
    requireThat(JSON.stringify(prior.lines) === JSON.stringify(lines), 'Order reference already used.', 409)
    return prior
  }
  requireThat(!closed, closed, 409)
  requireThat(!table.paused, 'Please contact the VIP desk about this table.', 409)
  requireThat(!lines.some((l) => l.alcohol) || adult === true, 'Confirm you are 18 or older.')
  const total = lines.reduce((s, l) => s + l.price * l.qty, 0)
  requireThat(request.expected === total, 'Prices have changed. Refresh and review your basket.', 409)
  requireThat(
    total <= balance(table, orders),
    'Insufficient prepaid credit. Check your balance and adjust the basket.',
    409,
  )
  return {
    ref,
    table: table.table,
    lines,
    total,
    key,
    pin,
    by,
    status: stages[0],
    at: now,
    events: [{ status: stages[0], at: now }],
    email: 'Queued',
  }
}
export function update(order, { status, reason, pin, adult, packed }, now) {
  requireThat(order, 'Order not found.', 404)
  const i = stages.indexOf(order.status)
  requireThat(
    i >= 0 && i < 3 && (status === stages[i + 1] || status === 'Cancelled'),
    'Order has changed. Refresh to see the latest status.',
    409,
  )
  if (status === 'Cancelled') {
    requireThat(
      typeof reason === 'string' && reason.trim() && reason.length <= 200,
      'Provide a cancellation reason.',
    )
    order.reason = reason.trim()
  }
  if (status === 'Ready')
    requireThat(
      Array.isArray(packed) && order.lines.every((l) => packed.includes(l.id)),
      'Check every line before marking ready.',
    )
  if (status === 'Collected') {
    requireThat(typeof pin === 'string' && pin === order.pin, 'The collection code does not match.', 403)
    requireThat(
      !order.lines.some((l) => l.alcohol) || adult === true,
      'Check proof of age before handover.',
    )
  }
  order.events.push({ status, at: now })
  order.status = status
  if (['Ready', 'Cancelled'].includes(status)) order.email = 'Queued'
  return order
}
export function visible(o, staff) {
  const { key, pin, ...publicOrder } = o
  if (!staff && !['Collected', 'Cancelled'].includes(o.status)) publicOrder.pin = pin
  return publicOrder
}
export function message(o, t) {
  const cancelled = o.status === 'Cancelled',
    ready = o.status === 'Ready'
  const title = cancelled ? 'Order cancelled' : ready ? 'Ready for collection' : 'Order confirmed'
  const guide = cancelled
    ? 'Your credit has been restored. ' + o.reason
    : (ready ? 'Your order is ready. ' : 'Wait for the ready notification. ') +
      'Show this email and your collection code at the VIP bar. Bring ID for alcohol.'
  const headline = `${title} · ${o.ref}`
  const text = [
    headline,
    event.dateLabel + ' · ' + event.venue,
    t.name + ' · VIP ' + t.table,
    guide,
    cancelled ? '' : 'Collection code  ' + o.pin,
    ...o.lines.map((l) => `${l.qty} × ${l.name} (${l.unit})   ${money(l.price * l.qty)}`),
    (cancelled ? 'Credit returned  ' : 'Prepaid total  ') + money(o.total),
    'VAT included. No payment due.',
    '18+ for alcohol. Enjoy responsibly.',
  ].join('\n')
  const html = `<div style="background:#f6f5f1;padding:24px 12px;font:16px Arial;color:#171719"><div style="max-width:490px;background:white;margin:auto;border-radius:14px;overflow:hidden"><div style="background:#163e33;color:white;padding:24px"><strong style="color:#f7ce7b;letter-spacing:2px">MAKARAPA DAY / VIP</strong><h1 style="font-size:26px">${title}</h1>${event.dateLabel} · ${event.venue}</div><div style="padding:24px"><strong>${h(o.ref)} &nbsp; / &nbsp; VIP ${h(t.table)} · ${h(t.name)}</strong><p>${h(guide)}</p>${cancelled ? '' : `<div style="padding:16px;background:#f6f5f1;text-align:center">Collection code<br><b style="letter-spacing:6px;font-size:32px">${h(o.pin)}</b></div>`}<table width="100%" cellpadding="6" style="font-size:14px;margin:16px 0">${o.lines.map((l) => `<tr><td>${l.qty} × ${h(l.name)}<br>${h(l.unit)}</td><td align="right">${money(l.qty * l.price)}</td></tr>`).join('')}</table><strong>${cancelled ? 'Credit returned' : 'Prepaid total'} &nbsp; ${money(o.total)}</strong><p>VAT included. No payment due.</p><small>18+ for alcohol. Enjoy responsibly.</small></div></div></div>`
  return { subject: 'Makarapa Day · ' + headline, text, html, to: [t.email] }
}
