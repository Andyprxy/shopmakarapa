import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seed, dashboard, name, run, active } from '../assets/js/preview.js'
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
