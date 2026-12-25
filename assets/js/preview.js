// Fictional event data. All monetary amounts stay in integer cents.
import { catalogue } from './catalogue.js'
import { publicEvent } from './config.js'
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
export const steps = ['Submitted', 'Confirmed', 'Preparing', 'Ready', 'Delivered']
export const active = (o) => steps.slice(0, -1).includes(o.status)
export const name = (p) => (p.brand + ' ' + p.variant).trim()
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
    untouched: allocation === available,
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
function place(db, uid, items, time = now(), requestKey = null, staff = false) {
  const u = account(db, uid),
    total = items.reduce((s, i) => s + i.price * i.qty, 0)
  const id = db.orders.length + 1
  const o = {
    id,
    owner: uid,
    number: u.number,
    created: time,
    source: staff ? 'Staff' : 'Guest',
    requestKey,
    previous: u.available,
    total,
    items,
    status: 'Submitted',
    timeline: [{ time, status: 'Submitted', actor: staff ? 'VIP desk' : 'VIP ' + u.number, reason: '' }],
  }
  db.orders.unshift(o)

  entry(db, uid, 'Debit', -total, 'Order', id, time)
  return o
}
function transition(db, o, status, reason = '', time = now()) {
  const actor = 'VIP desk'
  if (['Cancelled', 'Declined'].includes(status))
    entry(db, o.owner, 'Reversal', o.total, reason, o.id, time)
  if (status === 'Delivered')
    for (const i of o.items) db.products.find((p) => p.id === i.product).stock -= i.qty
  o.status = status
  o.timeline.push({ status, reason, time, actor })
}
export function seed() {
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
      stock:
        ['Olmeca', 'Veuve Clicquot', 'Bumbu'].includes(brand) && !variant.includes('Rich')
          ? 0
          : (brand === 'Cîroc' || brand === 'Glenfiddich') && i % 2 === 1
            ? 4
            : 18 + ((i * 7) % 25),
    }),
  )
  const db = {
    products,
    packages,
    owners: [],
    orders: [],
    ledger: [],
    baskets: {},
    audit: [],
    event: { ...publicEvent, phase: 'preorders', preorders: 'open', service: 'closed' },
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
    entry(db, uid, 'Allocation', pkg.allowance, pkg.name, null, minutesAgo(12000))
  })
  // Replay complete orders so chart values, balances and stock agree from the first visit.
  const fixtures = [
    [1, 'Don Julio 1942', 1, 'Jameson Original', 1],
    [2, 'Armand de Brignac Brut Gold', 1, 'Moët & Chandon Nectar Rosé', 1],
    [4, 'Dom Pérignon Vintage', 2, 'Hennessy XO', 1],
    [6, 'Johnnie Walker Black', 3, 'Savanna Dry', 4],
    [7, 'Hennessy VSOP', 2, 'Schweppes Tonic', 3],
    [9, 'Clase Azul Gold', 1, 'Still water', 2],
    [10, 'Jameson Original', 3, 'Corona Extra', 4],
    [11, 'Moët & Chandon Brut Impérial', 4, 'Billiato', 1],
    [13, 'Don Julio 1942', 2, 'Martell Blue Swift', 2],
    [12, 'Don Julio Ultima Reserva', 1, 'Still water', 4],
    [14, 'Don Julio Reposado', 2, 'Red Bull Original', 2],
    [16, 'Dom Pérignon Rosé', 3, 'Ice bucket', 4],
    [18, 'Hennessy VS', 3, 'Coca-Cola', 3],
    [20, 'Clase Azul Reposado', 1, 'Pongrácz Brut', 3],
    [23, 'Belvedere', 2, 'Red Bull Sugarfree', 4],
    [1, 'Hennessy VSOP', 2, 'Red Bull Original', 2],
    [3, 'Dom Pérignon Vintage', 2, 'Moët & Chandon Nectar Rosé', 1],
    [5, 'Hennessy XO', 2, 'Martell Blue Swift', 2],
    [8, 'Armand de Brignac Rosé', 1, 'Clase Azul Reposado', 2],
    [11, 'Glenfiddich 15', 3, 'Ice bucket', 1],
    [15, 'Johnnie Walker Gold Label Reserve', 3, 'Still water', 2],
    [17, 'Hennessy Paradis', 1, 'Corona Extra', 3],
    [19, 'The Macallan 18', 1, 'Savanna Light', 3],
    [21, 'Cîroc Pineapple', 2, 'Schweppes Dry Lemon', 4],
    [22, 'Don Julio 1942', 1, 'Schweppes Lemonade', 4],
    [24, 'Louis Roederer Cristal', 2, 'Pongrácz Brut', 2],
    [25, 'House of BNG Brut Rosé', 4, 'Graham Beck Brut', 2],
    [4, 'Glenfiddich 21', 3, 'Still water', 3],
    [9, 'Moët & Chandon Ice Impérial', 2, 'Ice bucket', 2],
    [10, 'Glenfiddich 15', 1, 'Ice bucket', 1],
    [16, 'Don Julio Reposado', 1, 'Coca-Cola', 2],
    [3, 'Martell Blue Swift', 2, 'Lemon and lime Platter', 2],
    [5, 'Armand de Brignac Brut Gold', 1, 'Ice bucket', 2],
    [6, 'Billiato', 2, 'Cranberry Juice', 2],
    [13, 'Hennessy VS', 3, 'Schweppes Ginger Ale', 2],
    [1, 'Moët & Chandon Nectar Impérial', 2],
    [8, 'Don Julio 1942', 1, 'Red Bull Original', 2],
    [7, 'Clase Azul Reposado', 1, 'Still water', 2],
    [12, 'Martell Blue Swift', 2, 'Savanna Dry', 3],
  ]
  function minutesAgo(m) {
    return new Date(Date.now() - m * 60000).toISOString()
  }
  const recent = [
    1360, 1280, 1150, 1030, 1000, 920, 820, 650, 620, 530, 510, 460, 410, 390, 315, 250, 240, 160, 131,
    125, 88, 77, 60, 51, 42, 36, 22, 14, 8, 3,
  ]
  fixtures.forEach(([uid, a, q1, b, q2], i) => {
    const elapsed = i < 9 ? 9550 - i * 940 : recent[i - 9]
    const time = (m) => minutesAgo(elapsed - m)
    const get = (n) => products.find((p) => name(p) === n)
    const items = [item(get(a), q1)]
    if (b) items.push(item(get(b), q2))
    const order = place(db, uid, items, time(0), null, i % 7 === 4)
    const state =
      i === 6
        ? 'Cancelled'
        : i === 21
          ? 'Declined'
          : [
              'Ready',
              'Preparing',
              'Confirmed',
              'Preparing',
              'Ready',
              'Confirmed',
              'Submitted',
              'Submitted',
              'Submitted',
            ][i - 30] || 'Delivered'
    if (!steps.includes(state)) transition(db, order, state, 'Requested by table owner', time(2))
    else
      for (let k = 1; k <= steps.indexOf(state); k++) {
        if (k === 3)
          for (const line of items) Object.assign(line, { packed_at: time(8), packed_by: 'VIP desk' })
        transition(db, order, steps[k], '', time(k * 3))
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
    return {
      ...p,
      reserved: required,
      required,
      shortage: Math.max(0, required - p.stock),
      left: p.active ? Math.max(0, p.stock - required) : 0,
    }
  })
}
function state(db, uid) {
  const u = account(db, uid)
  return {
    event: db.event,
    user: { ...u, package: u.packageName },
    products: stock(db).sort((a, b) => b.featured - a.featured || a.id - b.id),
    basket: db.baskets[uid] || [],
    orders: db.orders.filter((o) => o.owner === uid),
    ledger: db.ledger.filter((l) => l.owner === uid),
  }
}
export function dashboard(db) {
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
    audit: db.audit,
  }
}
function edit(db, uid, b, submit) {
  const { user, basket, products, event } = state(db, uid)
  if (submit) {
    check(b.key)
    const prior = db.orders.find((o) => o.owner === uid && o.requestKey === b.key)
    if (prior) return { id: prior.id }
  }
  check(b.version === user.version, 'Your basket changed. Review it again.')
  const available = event[event.phase] === 'open' && user.service
  const product = (id) => products.find((p) => p.id === id)
  if (!submit) {
    if (b.refresh) for (const i of basket) i.price = product(i.product).price
    else {
      const p = product(b.product),
        prior = basket.find((i) => i.product === b.product)
      const previousQty = prior?.qty || 0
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
      if (b.qty && (!prior || b.qty > previousQty))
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
    const order = place(db, uid, items, now(), b.key)
    db.baskets[uid] = []
    db.owners[uid - 1].version++
    return { id: order.id }
  }
  db.owners[uid - 1].version++
  return { user: state(db, uid).user, basket: db.baskets[uid] }
}
function manage(db, b) {
  const { action, id } = b
  const p = db.products.find((x) => x.id === id)
  const owner = db.owners[id - 1]
  if (action === 'manual') {
    check(owner && b.key && b.lines?.length)
    const prior = db.orders.find((o) => o.owner === id && o.requestKey === b.key)
    if (prior) return { id: prior.id }
    check(owner.service && db.event[db.event.phase] === 'open', 'Ordering is paused.')
    const u = account(db, id)
    check(u.available === b.available, 'The balance changed. Reopen the order to review it.')
    const available = stock(db)
    const seen = new Set()
    const items = b.lines.map(({ product, price, qty }) => {
      const drink = available.find((x) => x.id === product)
      check(drink && !seen.has(product) && Number.isInteger(qty) && qty > 0 && qty <= 999)
      seen.add(product)
      check(drink.price === price && qty <= drink.left, 'Stock or price changed. Check the menu again.')
      check(owner.adult || drink.free, 'Age check required.')
      return item(drink, qty)
    })
    check(items.reduce((sum, i) => sum + i.qty * i.price, 0) <= u.available, 'Insufficient tab balance.')
    const order = place(db, id, items, now(), b.key, true)
    return { id: order.id }
  }
  if (action === 'progress') {
    const o = db.orders.find((x) => x.id === id)
    check(o && active(o), 'Order already finalised.')
    const u = db.owners[o.owner - 1]
    if (b.status === 'pack') {
      check(o.status === 'Preparing')
      const i = o.items.find((x) => x.product === b.product)
      i.packed_at = b.packed ? now() : null
      i.packed_by = b.packed ? 'VIP desk' : null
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
    check(
      p && Number.isInteger(b.stock) && b.stock >= 0 && b.stock <= 100000 && b.previous === p.stock,
      'Reopen this item and check the current quantity.',
    )
    const held = stock(db).find((x) => x.id === id).reserved
    check(b.stock >= held, 'Stock cannot fall below the reserved quantity.')
    check(b.stock !== p.stock, 'Enter a different quantity.')
    db.audit.unshift({ id, time: now(), before: p.stock, after: b.stock, reason: b.reason })

    p.stock = b.stock
  } else if (action === 'event') {
    check(['preorders', 'service'].includes(b.phase) && ['open', 'paused', 'closed'].includes(b.status))
    db.event.phase = b.phase
    db.event[b.phase] = b.status
  } else check(false)
  return { ok: true }
}

export function run(db, uid, action, payload = {}) {
  if (action === 'session')
    return {
      event: db.event,
      signed: !!db.owners[uid - 1],
      tables: db.owners.map((o) => ({
        id: o.id,
        number: o.number,
        name: o.name,
        packageName: db.packages[o.package - 1].name,
      })),
    }
  if (action === 'login') {
    check(
      db.owners[Number(payload.table) - 1] && payload.code?.trim(),
      'Choose a table and enter a demo code.',
    )
    return { uid: Number(payload.table) }
  }
  if (action === 'dashboard') return dashboard(db)
  if (action === 'manage') return manage(db, payload)
  check(db.owners[uid - 1], 'Choose your name to open your tab.')
  if (action === 'state') return state(db, uid)
  if (action === 'lookup')
    return { id: db.orders.find((o) => o.owner === uid && o.requestKey === payload.key)?.id }
  if (['submit', 'basket'].includes(action)) return edit(db, uid, payload, action === 'submit')
  check(false)
}
