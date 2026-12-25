import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  seed,
  dashboard,
  name,
  run,
  active,
  migrateEventDay,
  spendingSeries,
} from '../assets/js/preview.js'
import { art, profile } from '../assets/js/art.js'

function demo() {
  let db = seed()
  function act(action, payload = {}, id = 1) {
    // Model a committed transaction as the browser does in connection.js.
    const copy = structuredClone(db)
    const result = run(copy, id, action, payload)
    db = copy
    return result
  }
  const state = () => act('state')
  const find = (n) => state().products.find((p) => name(p) === n)
  const add = (n, qty = 1) => {
    const { id: product, price } = find(n)
    return act('basket', { product, price, qty, version: state().user.version })
  }
  const payload = () => {
    const { user, basket, products } = state()
    return {
      key: 'test',
      version: user.version,
      available: user.available,
      lines: basket.map((i) => {
        const p = products.find((x) => x.id === i.product)
        return [i.product, i.qty, i.price, name(p), p.unit, p.free]
      }),
    }
  }
  return { act, state, find, add, payload }
}

test('Seeded tabs, orders and units reconcile', () => {
  const db = seed()
  const { owners, orders, stock } = dashboard(db)
  assert.equal(owners.length, 30)
  assert.equal(orders.length, 39)
  assert.equal(stock.length, 226)
  assert.equal(new Set(stock.map(name)).size, stock.length)
  assert.equal(new Set(owners.map((u) => u.number)).size, owners.length)
  for (const u of owners) {
    const debits = orders.filter((o) => o.owner === u.id && (active(o) || o.status === 'Delivered'))
    assert.equal(
      u.spent,
      debits.reduce((n, o) => n + o.total, 0),
    )
    assert.equal(u.spent + u.available, u.allocation)
    assert.ok(u.available >= 0)
  }
  for (const p of stock) {
    assert.equal(p.left, p.stock - p.reserved)
    assert.ok(p.left >= 0)
    assert.ok(!art(p).includes('undefined'))
  }
  assert.ok(new Set(stock.map(profile)).size >= 50)
})
test('Guest order is debited once and cancellation reverses it exactly once', () => {
  const { act, add, state, find, payload } = demo()
  const before = find('Don Julio Reposado').left
  add('Don Julio Reposado')
  add('Martell Blue Swift')
  assert.equal(state().user.available, 2900000)
  const request = payload()
  const { id } = act('submit', request)
  assert.equal(act('submit', request).id, id)
  assert.equal(state().user.available, 2450000)
  assert.equal(find('Don Julio Reposado').left, before - 1)
  const credit = { action: 'progress', id, status: 'Cancelled', reason: 'Changed order' }
  assert.throws(() => act('manage', { ...credit, reason: '' }))
  act('manage', credit)
  assert.throws(() => act('manage', credit))
  assert.equal(state().user.available, 2900000)
  assert.equal(find('Don Julio Reposado').left, before)
})
test('Staff orders respect funds and preserve the guest basket', () => {
  const { act, state, add, payload, find } = demo()
  add('Still water')
  const request = payload()
  const p = find('Hennessy VS')
  const manual = {
    action: 'manual',
    id: 1,
    available: 2900000,
    key: 'manual',
    lines: [{ product: p.id, qty: 1, price: p.price }],
  }
  assert.throws(() => act('manage', { ...manual, lines: [...manual.lines, ...manual.lines] }))
  assert.equal(act('manage', manual).id, act('manage', manual).id)
  assert.equal(state().user.available, 2760000)
  assert.equal(state().basket.length, 1)
  assert.throws(() => act('submit', request))
  assert.throws(() => add('Dom Pérignon Vintage', 3))
  assert.equal(state().basket.length, 1)
})
test('Last unit can only be reserved once, even with two open reviews', () => {
  const { act, state, find, add, payload } = demo()
  const p = find('Jameson Original')
  act('manage', { action: 'stock', id: p.id, previous: p.stock, stock: 1 })
  add(name(p))
  const review = payload()
  act('manage', {
    action: 'manual',
    id: 30,
    available: 1900000,
    key: 'last',
    lines: [{ product: p.id, price: p.price, qty: 1 }],
  })
  assert.throws(() => act('submit', review))
  assert.throws(() => act('manage', { action: 'stock', id: p.id, previous: 1, stock: 0 }))
  assert.equal(find(name(p)).left, 0)
  assert.equal(state().user.available, 2900000)
})
test('Paused orders, stale prices and incomplete handover are rejected', () => {
  const { act, state, add, payload } = demo()
  add('Hennessy VS')
  const request = payload()
  const changed = structuredClone(request)
  changed.lines[0][2] = 1
  assert.throws(() => act('submit', changed))
  act('manage', { action: 'event', phase: 'service', status: 'closed' })
  assert.throws(() => act('submit', request))
  act('manage', { action: 'event', phase: 'service', status: 'open' })
  const { id } = act('submit', request)
  const progress = (status) => act('manage', { action: 'progress', id, status })
  progress('Confirmed')
  progress('Preparing')
  assert.throws(() => progress('Ready'))
  act('manage', { action: 'progress', id, status: 'pack', product: request.lines[0][0], packed: true })
  progress('Ready')
  assert.throws(() => progress('Delivered'))
  act('manage', { action: 'progress', id, status: 'Delivered', ageChecked: true })
  assert.equal(state().orders[0].status, 'Delivered')
})

function checkEventTimes(db) {
  const start = Date.parse('2026-12-28T00:00:00+02:00')
  const inDay = (t) => assert.ok(Date.parse(t) >= start && Date.parse(t) < start + 86400000, t)
  for (const order of db.orders) {
    inDay(order.created)
    assert.equal(order.created, order.timeline[0].time)
    order.timeline.forEach((step, i) => {
      inDay(step.time)
      if (i) assert.ok(step.time >= order.timeline[i - 1].time)
    })
    for (const line of order.items) if (line.packed_at) inDay(line.packed_at)
  }
  for (const row of [...db.ledger, ...db.audit]) inDay(row.time)
  const series = spendingSeries(dashboard(db))
  assert.equal(
    series.at(-1).used,
    dashboard(db).owners.reduce((n, u) => n + u.spent, 0),
  )
  assert.equal(series.at(-1).time, db.eventTime)
  assert.ok(series.every((p) => p.time >= start && p.time < start + 86400000))
}
test('Event-day time is stable across dates, credits, stock changes and extended demos', () => {
  const db = seed()
  checkEventTimes(db)
  assert.equal(db.eventTime, Date.parse('2026-12-28T19:41+02:00'))
  const p = db.products[0]
  const change = (payload) => run(db, 0, 'manage', payload)
  const { id } = change({
    action: 'manual',
    id: 1,
    key: 'staff',
    available: 2900000,
    lines: [{ product: p.id, price: p.price, qty: 1 }],
  })
  assert.equal(db.orders[0].created, '2026-12-28T17:42:00.000Z')
  checkEventTimes(db)
  change({ action: 'progress', id, status: 'Cancelled', reason: 'Table request' })
  assert.equal(db.ledger[0].time, db.orders[0].timeline.at(-1).time)
  checkEventTimes(db)
  for (let i = 0; i < 1000; i++)
    change({ action: 'stock', id: p.id, previous: p.stock, stock: p.stock + 1 })
  checkEventTimes(db)
})
test('Migrating a saved multi-day demo keeps economic data and time relationships', () => {
  const db = seed()
  const p = db.products[0]
  run(db, 1, 'basket', { product: p.id, price: p.price, qty: 1, version: 0 })
  run(db, 0, 'manage', { action: 'progress', id: 39, status: 'Confirmed' })
  run(db, 0, 'manage', { action: 'stock', id: p.id, stock: p.stock + 7, previous: p.stock })
  run(db, 0, 'manage', {
    action: 'manual',
    id: 1,
    key: 'first',
    available: 2900000,
    lines: [{ product: p.id, price: p.price, qty: 1 }],
  })
  run(db, 0, 'manage', { action: 'progress', id: 40, status: 'Cancelled', reason: 'Owner request' })
  const snapshot = structuredClone(db)
  delete db.eventTime
  Object.assign(db.event, { phase: 'preorders', preorders: 'open', service: 'closed' })
  const previous = (t) => new Date(Date.parse(t) - 86400000 * 4).toISOString()
  for (const o of db.orders) {
    o.created = previous(o.created)
    for (const t of o.timeline) t.time = previous(t.time)
    for (const item of o.items) if (item.packed_at) item.packed_at = previous(item.packed_at)
  }
  for (const row of [...db.ledger, ...db.audit]) row.time = previous(row.time)
  assert.equal(migrateEventDay(db), true)
  checkEventTimes(db)
  assert.deepEqual(db, snapshot)
  assert.equal(migrateEventDay(db), false)
})
