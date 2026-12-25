// Fictional, tab-scoped rehearsal only. Never loaded by the n8n connection.
import { catalogue } from './catalogue.js'
import { mode, publicEvent } from './config.js'
const names = [
  'Thabo Mokoena',
  'Lerato Dube',
  'Palesa Maseko',
  'Lethabo Ndlovu',
  'Sipho Nkosi',
  'Neo Radebe',
  'Anele Khumalo',
  'Mandisa Baloyi',
  'Zanele Mokoena',
  'Kagiso Dlamini',
  'Kabelo Molefe',
  'Naledi Motsepe',
  'Themba Naidoo',
  'Refilwe Modise',
  'Tshepo Mosala',
  'Lindiwe Zulu',
  'Karabo Mabena',
  'Tumi Mokwena',
  'Katlego Motaung',
  'Sibongile Khoza',
  'Andile Maseko',
  'Nandi Nkomo',
  'Buhle Molefe',
  'Rethabile Nkosi',
  'Ayanda Mahlangu',
  'Mpho Buthelezi',
  'Sello Dube',
  'Mandla Sithole',
  'Boitumelo Madiba',
  'Nokuthula Langa',
]
const key = 'makarapa:walkthrough:v1:' + new URL('../../', import.meta.url).pathname
const sections =
  'overview accounts packages menu orders preparation inventory procurement reports settings'.split(' ')
const steps = ['Submitted', 'Confirmed', 'Preparing', 'Ready', 'Delivered']
const active = (o) => steps.slice(0, -1).includes(o.status)
const name = (p) => (p.brand + ' ' + p.variant).trim()
const now = () => new Date().toISOString()
const check = (ok, message = 'Please check your selection.') => {
  if (!ok) throw Object.assign(Error(message), { status: 409 })
}
function entry(db, uid, kind, amount, reason, order_id = null, time = now()) {
  db.ledger.unshift({
    id: db.ledger.length + 1,
    owner: uid,
    number: db.owners[uid - 1].number,
    kind,
    amount,
    reason,
    order_id,
    time,
  })
}
function account(db, uid) {
  const o = db.owners[uid - 1]
  const entries = db.ledger.filter((x) => x.owner === uid)
  const sum = (rows) => rows.reduce((s, l) => s + l.amount, 0)
  const allocation = sum(entries.filter((l) => !l.order_id)),
    available = sum(entries)
  const pkg = db.packages.find((p) => p.id === o.package)
  return {
    ...o,
    allocation,
    available,
    spent: allocation - available,
    untouched: !entries.some((l) => l.order_id),
    price: pkg.price,
    packageName: pkg.name,
  }
}
function item(p, qty) {
  return {
    product: p.id,
    qty,
    price: p.price,
    name: name(p),
    unit: p.unit,
    alcohol: !p.free,
    packed_at: null,
    packed_by: null,
  }
}
function place(db, uid, items, time = now(), requestKey = null) {
  const u = account(db, uid),
    total = items.reduce((s, i) => s + i.price * i.qty, 0)
  const id = db.orders.length + 1
  const o = {
    id,
    owner: uid,
    number: u.number,
    created: time,
    previous: u.available,
    total,
    items,
    status: 'Submitted',
    timeline: [{ time, status: 'Submitted', actor: 'VIP ' + u.number, reason: '' }],
  }
  db.orders.unshift(o)
  if (requestKey) db.last[uid] = { id, requestKey }
  entry(db, uid, 'Debit', -total, 'Order', id, time)
  return o
}
function transition(db, o, status, reason = '', time = now()) {
  const actor = 'Preview team'
  if (['Cancelled', 'Declined'].includes(status))
    entry(db, o.owner, 'Reversal', o.total, reason, o.id, time)
  if (status === 'Delivered')
    for (const i of o.items) db.products.find((p) => p.id === i.product).stock -= i.qty
  o.status = status
  o.timeline.push({ status, reason, time, actor })
}
function seed() {
  const packages = ['Silver', 'Gold', 'Platinum', 'Diamond'].map((name, i) => {
    const price = [2000000, 3000000, 5000000, 7500000][i]
    return { id: i + 1, name, price, allowance: price - 100000 }
  })
  const products = catalogue().map(
    ([brand, variant, category, unit, price, free, featured, keywords, style], i) => ({
      id: i + 1,
      brand,
      variant,
      category,
      unit,
      price,
      free,
      featured,
      keywords,
      style,
      active: 1,
      photo: '',
      stock: ['Olmeca', 'Veuve Clicquot'].includes(brand) ? 0 : 24,
    }),
  )
  const db = {
    products,
    packages,
    owners: [],
    orders: [],
    ledger: [],
    baskets: {},
    last: {},
    guest: 0,
    team: false,
    audit: [],
    event: { ...publicEvent, phase: 'preorders', preorders: 'open', service: 'closed', strict: false },
  }
  names.forEach((owner, i) => {
    const uid = i + 1,
      pkg = packages[[2, 0, 1, 3][i % 4]]
    db.owners.push({
      id: uid,
      name: owner,
      number: String(uid).padStart(3, '0'),
      package: pkg.id,
      adult: true,
      service: true,
      version: 0,
    })
    const time = (m) => new Date(Date.now() - (3000 - i * 80 - m) * 60000).toISOString()
    entry(db, uid, 'Allocation', pkg.allowance, pkg.name, null, time(-30))
    if (i >= 18) return
    const pick =
      i === 0
        ? 'Dom Pérignon Vintage'
        : i === 1
          ? 'Jameson Original'
          : [
              'Martell Blue Swift',
              'Don Julio 1942',
              'Still water',
              'Hennessy VS',
              'Veuve Clicquot Rich',
            ][i % 5]
    const o = place(
      db,
      uid,
      [
        item(
          products.find((p) => name(p) === pick),
          i === 1 ? 19 : 2,
        ),
      ],
      time(0),
    )
    const state = [
      'Delivered',
      'Delivered',
      'Preparing',
      'Ready',
      'Confirmed',
      'Submitted',
      'Cancelled',
      'Declined',
    ][i % 8]
    if (!steps.includes(state)) transition(db, o, state, 'Service cancelled', time(2))
    else
      for (let k = 1; k <= steps.indexOf(state); k++) {
        if (k === 3) Object.assign(o.items[0], { packed_at: time(8), packed_by: 'Preview team' })
        transition(db, o, steps[k], '', time(k * 3))
      }
  })
  return db
}
function stock(db) {
  const reserved = new Map()
  for (const o of db.orders.filter(active))
    for (const i of o.items) reserved.set(i.product, (reserved.get(i.product) || 0) + i.qty)
  return db.products.map((p) => {
    const required = reserved.get(p.id) || 0
    const strict = db.event.phase === 'service' || db.event.strict
    return {
      ...p,
      reserved: required,
      required,
      shortage: Math.max(0, required - p.stock),
      left: !p.active ? 0 : strict ? Math.max(0, p.stock - required) : 999,
    }
  })
}
function state(db) {
  const uid = db.guest,
    u = account(db, uid)
  return {
    event: db.event,
    user: { ...u, package: u.packageName },
    products: stock(db).sort((a, b) => b.featured - a.featured || a.id - b.id),
    basket: db.baskets[uid] || [],
    orders: db.orders.filter((o) => o.owner === uid),
    ledger: db.ledger.filter((l) => l.owner === uid),
  }
}
function dashboard(db) {
  const orders = db.orders.map((o) => {
    const u = db.owners[o.owner - 1]
    return { ...o, name: u.name, service: u.service, adult: u.adult }
  })
  return {
    event: db.event,
    owners: db.owners.map((o) => account(db, o.id)),
    packages: db.packages,
    products: db.products,
    orders,
    ledger: db.ledger,
    pending: orders.filter(active).length,
    stock: stock(db).sort((a, b) => b.shortage - a.shortage || b.required - a.required),
    staff: [],
    audit: db.audit,
    integration: { mode: 'preview', verification: false, queued: 0 },
  }
}
function edit(db, b, submit) {
  const { user, basket, products, event } = state(db),
    uid = user.id
  if (submit && db.last[uid]?.requestKey === b.key) return { id: db.last[uid].id }
  check(b.version === user.version, 'Your basket changed. Review it again.')
  const available = event[event.phase] === 'open' && user.service
  const product = (id) => products.find((p) => p.id === id)
  if (!submit) {
    if (b.refresh) for (const i of basket) i.price = product(i.product).price
    else {
      const p = product(b.product),
        prior = basket.find((i) => i.product === b.product)
      check(p && Number.isInteger(b.qty) && b.qty >= 0 && b.qty <= 999)
      if (b.qty > (prior?.qty || 0)) {
        check(available && b.qty <= p.left && (user.adult || p.free), 'This item cannot be added.')
        check(
          b.price === p.price && (!prior || prior.price === p.price),
          'Please review updated prices.',
        )
      }
      if (!b.qty && prior) basket.splice(basket.indexOf(prior), 1)
      else if (prior) prior.qty = b.qty
      else if (b.qty) basket.push({ product: p.id, price: p.price, qty: b.qty })
      if (b.qty)
        check(basket.reduce((s, i) => s + i.qty * i.price, 0) <= user.available, 'Insufficient balance.')
    }
    db.baskets[uid] = basket.sort((a, b) => a.product - b.product)
  } else {
    check(
      available && basket.length && b.available === user.available,
      'Review the balance and ordering window again.',
    )
    const items = basket.map((i) => {
      const p = product(i.product)
      check(
        i.price === p.price && i.qty <= p.left && (p.free || user.adult),
        'Menu or stock changed. Review the order again.',
      )
      return item(p, i.qty)
    })
    check(items.reduce((s, i) => s + i.qty * i.price, 0) <= user.available)
    check(
      JSON.stringify(
        items.map((i) => [i.product, i.qty, i.price, i.name, i.unit, product(i.product).free]),
      ) === JSON.stringify(b.lines),
    )
    place(db, uid, items, now(), b.key)
    db.baskets[uid] = []
  }
  db.owners[uid - 1].version++
  if (submit) return { id: db.last[uid].id }
  return { user: state(db).user, basket: db.baskets[uid] }
}
function manage(db, b) {
  const { action, id } = b
  const p = db.products.find((x) => x.id === id)
  const owner = db.owners[id - 1]
  if (action === 'progress') {
    const o = db.orders.find((x) => x.id === id)
    check(o && active(o), 'Order already finalised.')
    const u = db.owners[o.owner - 1]
    if (b.status === 'pack') {
      check(o.status === 'Preparing')
      const i = o.items.find((x) => x.product === b.product)
      i.packed_at = b.packed ? now() : null
      i.packed_by = b.packed ? 'Preview team' : null
    } else {
      if (['Cancelled', 'Declined'].includes(b.status)) check(b.reason?.trim(), 'Enter a reason.')
      else {
        check(
          u.service && steps[steps.indexOf(o.status) + 1] === b.status,
          'Check service or refresh the queue.',
        )
        if (['Ready', 'Delivered'].includes(b.status))
          check(
            o.items.every((i) => i.packed_at),
            'Pack all items first.',
          )
        if (b.status === 'Delivered') {
          check(
            o.items.every((i) => !i.alcohol || (u.adult && b.ageChecked)),
            'Check age before handover.',
          )
          check(
            o.items.every((i) => db.products.find((x) => x.id === i.product).stock >= i.qty),
            'Receive stock first.',
          )
        }
      }
      transition(db, o, b.status, b.reason)
    }
  } else if (action === 'service') {
    owner.service = b.service
    owner.adult = b.adult
  } else if (action === 'stock') {
    check(Number.isInteger(b.stock) && b.stock >= 0 && b.previous === p.stock)
    p.stock = b.stock
  } else if (action === 'adjust') {
    check(b.amount && b.reason?.trim() && account(db, id).available + b.amount >= 0)
    entry(db, id, 'Adjustment', b.amount, b.reason)
  } else if (action === 'event') {
    for (const k of ['phase', 'preorders', 'service', 'strict']) db.event[k] = b[k]
  } else if (action === 'product') {
    check(b.price > 0 && b.brand && b.unit && b.category)
    const reserved = stock(db).find((x) => x.id === id)?.reserved
    check(
      !reserved ||
        (b.brand === p.brand && b.variant === p.variant && b.unit === p.unit && !!b.free === !!p.free),
      'Keep the original product and unit while reserved.',
    )
    const record = p || { id: db.products.length + 1, stock: 0, style: 'generic', photo: '' }
    for (const k of [
      'brand',
      'variant',
      'category',
      'unit',
      'price',
      'keywords',
      'featured',
      'free',
      'active',
    ])
      record[k] = b[k]
    if (!p) db.products.push(record)
  } else if (action === 'package') {
    const record = { name: b.name, price: b.price, allowance: b.allowance }
    if (id)
      Object.assign(
        db.packages.find((p) => p.id === id),
        record,
      )
    else db.packages.push({ ...record, id: db.packages.length + 1 })
  } else check(false, 'This action requires the connected service.')
  db.audit.unshift({
    time: now(),
    actor: 'Preview team',
    action,
    detail: [id, b.status].filter(Boolean).join(' · '),
  })
  return { ok: true }
}
export function simulate(action, staff, payload) {
  check(mode === 'preview')
  if (action === 'reset') {
    sessionStorage.removeItem(key)
    return { ok: true }
  }
  const previous = sessionStorage.getItem(key)
  const db = previous ? JSON.parse(previous) : seed()
  const save = () => sessionStorage.setItem(key, JSON.stringify(db))
  if (!previous) save()
  if (action === 'session')
    return {
      event: db.event,
      signed: staff ? db.team : !!db.guest,
      challenge: false,
      staff: staff ? { id: 1, role: 'Preview', name: 'Preview team', sections } : undefined,
      tables: db.owners.map((o) => ({
        id: o.id,
        number: o.number,
        name: o.name,
        packageName: db.packages[o.package - 1].name,
      })),
      capabilities: { guestAccess: true, staffAccess: true, ordering: true, staffChanges: true },
    }
  if (action === 'login') {
    if (staff) db.team = true
    else {
      check(db.owners[Number(payload.table) - 1])
      db.guest = Number(payload.table)
    }
    save()
    return { ok: true }
  }
  if (action === 'logout') {
    if (staff) db.team = false
    else db.guest = 0
    save()
    return { ok: true }
  }
  if (staff ? !db.team : !db.guest) throw Object.assign(Error('Open a preview first.'), { status: 401 })
  if (staff && action === 'dashboard') return dashboard(db)
  if (!staff && action === 'state') return state(db)
  if (!staff && action === 'lookup')
    return { id: db.last[db.guest]?.requestKey === payload.key ? db.last[db.guest].id : null }
  let result
  if (staff && action === 'manage') result = manage(db, payload)
  else if (!staff && ['submit', 'basket'].includes(action))
    result = edit(db, payload, action === 'submit')
  else check(false, 'Unavailable in preview.')
  save()
  return result
}
