import { place, update, service, visible, requireThat, getLines } from './model.js'
export const staffCode = 'DESK-2026'
export const samples = [
  'Thabo Mokoena',
  'Lerato Dube',
  'Kabelo Molefe',
  'Nandi Khumalo',
  'Karabo Nkosi',
  'Zanele Maseko',
  'Sipho Ndlovu',
  'Palesa Motaung',
  'Tumelo Radebe',
  'Boitumelo Mokoena',
].map((name, i) => ({
  name,
  table: String(i + 1).padStart(3, '0'),
  email: 'vip' + (i + 1) + '@example.test',
  plan: i === 8 ? 'SEAT6' : i === 9 ? 'SEAT10' : i % 2 ? 'VIP10' : 'VIP6',
  code: [
    'VIP-A7K4',
    'VIP-R9C2',
    'VIP-U8L3',
    'VIP-M3P6',
    'VIP-H7X5',
    'VIP-J5Q2',
    'VIP-K6W9',
    'VIP-S2V4',
    'VIP-B7Y9',
    'VIP-F8N3',
  ][i],
  paused: false,
}))
export const previewNow = () => Date.parse('2026-12-28T17:00:00+02:00') + (Date.now() % 14400000)
export function seed() {
  const orders = [],
    now = previewNow()
  const carts = [
    { brut: 2, still: 4 },
    { djr: 1, sch0: 4 },
    { 'jameson-shot': 6, apple: 2 },
    { yellow: 1, still: 3 },
    { vsop: 2, coke: 6 },
    { dom: 1 },
    { 'djb-shot': 4, corona: 3 },
    { nectar15: 1, still: 6 },
  ]
  carts.forEach((cart, i) => {
    const t = samples[1 + (i % 7)],
      at = now - (8 - i) * 3000000
    const o = place(
      t,
      orders,
      {
        cart,
        key: 'preview-event-000' + i,
        adult: true,
        expected: getLines(cart).reduce((s, l) => s + l.price * l.qty, 0),
      },
      '',
      at,
      'MD-00' + (21 + i),
      String(762350 + i),
    )
    const n = [3, 3, 3, 2, 1, 2, 1, 0][i]
    ;['Preparing', 'Ready', 'Collected']
      .slice(0, n)
      .forEach((status, j) =>
        update(o, { status, packed: Object.keys(cart), adult: true, pin: o.pin }, at + 60000 * (j + 1)),
      )
    o.email = 'Preview'
    orders.push(o)
  })
  return { tables: structuredClone(samples), orders, enabled: true }
}
export function simulate(db, who, staff, action, d) {
  const t = db.tables.find((t) => t.table === who)
  const signed = staff ? who === 'desk' : !!t
  const orders = staff ? db.orders : db.orders.filter((o) => o.table === who)
  const closed = service(db.enabled, Date.now(), true)
  if (action === 'session')
    return !signed
      ? { signed: false }
      : {
          signed,
          closed,
          enabled: db.enabled,
          tables: (staff ? db.tables : [t]).map(({ code, ...t }) => t),
          orders: orders.map((o) => visible(o, staff)).reverse(),
        }
  requireThat(signed, 'Sign in again.', 401)
  if (action === 'place') {
    const table = staff ? db.tables.find((t) => t.table === d.table) : t
    requireThat(table)
    const o = place(
      table,
      orders,
      d,
      closed,
      previewNow(),
      'MD-' + String(21 + db.orders.length).padStart(4, '0'),
      String(Math.floor(100000 + Math.random() * 900000)),
      staff ? 'VIP desk' : 'VIP',
    )
    o.email = 'Preview'
    if (!orders.includes(o)) db.orders.push(o)
    return { ref: o.ref }
  }
  requireThat(staff, 'Staff access required.', 403)
  if (action === 'update')
    update(
      orders.find((o) => o.ref === d.ref),
      d,
      previewNow(),
    ).email = 'Preview'
  else if (action === 'toggle') db.enabled = !!d.enabled
  else if (action === 'pause') db.tables.find((t) => t.table === d.table).paused = !!d.paused
  else throw Error('Unknown action')
  return {}
}
