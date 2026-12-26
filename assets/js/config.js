export const event = {
  date: '2026-12-28',
  venue: 'Uniq Shisanyama, Mabopo',
  dateLabel: '28 December 2026',
  theme: 'Colour Ya Manyora',
}
export const packages = {
  VIP6: { seats: 6, ticket: 25000, credit: 21500 },
  VIP10: { seats: 10, ticket: 50000, credit: 44500 },
  SEAT6: { seats: 6, ticket: 6000, credit: 0 },
  SEAT10: { seats: 10, ticket: 10000, credit: 0 },
}
export const stages = ['Confirmed', 'Preparing', 'Ready', 'Collected', 'Cancelled']
export const money = (amount) => 'R' + amount.toLocaleString('en-US')
export const clock = (date) =>
  new Date(date).toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'Africa/Johannesburg',
  })
export const escapeHTML = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')

export const webhooks = {
  GET: 'https://engine.automania.cloud/webhook/makarapa-2026-session',
  POST: 'https://engine.automania.cloud/webhook/makarapa-2026-action',
}
