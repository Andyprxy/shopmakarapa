import {
  app,
  demo,
  storage,
  $,
  $$,
  url,
  h,
  link,
  api,
  session,
  icon,
  money,
  page,
  brand,
  ref,
  date,
  clock,
  stamp,
  norm,
  notify,
  failure,
  go,
  logout,
  support,
  otpField,
} from './ui.js'
import { art } from './art.js'
let data,
  products,
  cart,
  user,
  event,
  total,
  count,
  projected,
  open,
  editing = false,
  polling = false
const param = new URLSearchParams(location.search),
  id = Number(param.get('id'))
const name = (p) => (p.brand + ' ' + p.variant).trim()
const current = { product: 'menu', review: 'basket', receipt: 'history' }[page] || page
const tabs = [
  ['vip', 'tab', 'My Tab'],
  ['menu', 'menu', 'Menu'],
  ['basket', 'basket', 'Basket'],
  ['history', 'history', 'History'],
]
const filters = JSON.parse(storage.getItem('md-menu') || '{}')
if (param.has('water'))
  Object.assign(filters, { search: '', free: false, within: false, category: 'Water', y: 0 })
function update(state) {
  data = { ...data, ...state }
  ;({ user, event } = data)
  products = new Map(data.products.map((p) => [p.id, p]))
  cart = data.basket.map((item) => ({ ...item, p: products.get(item.product) }))
  count = cart.reduce((n, i) => n + i.qty, 0)
  total = cart.reduce((n, i) => n + i.price * i.qty, 0)
  projected = user.available - total
  open = event[event.phase] === 'open' && user.service
}
function nav() {
  return `<nav class="dock" aria-label="Guest navigation">${tabs.map(([to, i, label]) => `<a href="${url(to + '/')}" ${current === to ? 'aria-current="page"' : ''}>${icon(i, 23)}${label}${to === 'basket' ? `<b class="count" ${count ? '' : 'hidden'}>${count}</b>` : ''}</a>`).join('')}</nav>`
}
function tracker(compact = false) {
  const { spent, allocation, available } = user
  const percent = (n) => (allocation ? Math.min(100, Math.max(0, (n * 100) / allocation)) : 0)
  const usage = percent(spent + total)
  const warn =
    projected < 0
      ? 'Short by ' + money(-projected)
      : !allocation
        ? 'No allocation'
        : usage >= 75
          ? (usage >= 100 ? '100' : usage >= 90 ? '90' : '75') +
            '% of tab ' +
            (total ? 'projected' : 'used')
          : ''
  const bar = `<div class="bar" aria-hidden="true"><i style="width:${percent(spent)}%"></i><i style="width:${Math.min(100 - percent(spent), percent(total))}%"></i></div>`
  return `<section class="tracker ${compact ? 'compact' : 'card'}" aria-label="Tab balance" aria-live="polite">
 <div class="spread amount"><div><strong>${money(available)}</strong> available</div>${compact ? link('basket/', icon('basket', 18) + ' ' + money(total)) : `<span class="tag">${event.phase === 'service' ? 'Event day' : 'Pre-orders'}</span>`}</div>
 ${bar}<div class="legend">
 <div><i></i>${compact ? 'Ordered' : 'Already ordered'} <b>${money(spent)}${compact ? '' : ' <small>of ' + money(allocation) + '</small>'}</b></div>
 <div><i></i>${compact ? 'Basket' : 'In basket'} <b>${money(total)}</b></div>
 <div><i></i>${compact ? 'Left after' : 'Left if you confirm'} <b>${money(projected)}</b></div>
 </div>
 ${warn ? '<div class="caution">' + warn + '</div>' : ''}
 ${!open ? '<div class="caution">' + (user.service ? 'Ordering ' + event[event.phase] : 'Table service paused') + ' · History and help are available</div>' : ''}
 </section>`
}
const badge = (status) =>
  `<span class="tag ${status === 'Delivered' ? 'green' : ''}">${h(status)}</span>`
function orderRow(o, latest = false) {
  return link(
    'receipt/?id=' + o.id,
    `<div class="stack tight">
 <div class="spread"><b>${latest ? 'Latest order' : ref(o.id)} <small>· ${clock(o.created)}</small></b>${badge(o.status)}</div>
 <p class="summary">${h(o.items.map((i) => i.qty + ' × ' + i.name).join(', '))}</p>
 <div class="spread"><strong>${money(o.total)}</strong><span class="line">View receipt ${icon('next', 16)}</span></div></div>`,
    'card order-row',
  )
}
function home() {
  return `<div class="welcome"><div class="eyebrow">VIP ${h(user.number)} · ${h(user.package)}</div><h1>${h(user.name)}</h1></div>
 ${tracker()}
 ${link('menu/', 'Browse drinks ' + icon('arrow'), 'btn')}
 ${data.orders.length ? orderRow(data.orders[0], true) : '<div class="card"><h3>No orders yet</h3><p>Your receipts will appear here.</p></div>'}
 <div class="spread">${link('menu/?water=1', icon('water') + ' Water')}${link('account/', icon('help') + ' Get help')}</div>`
}
function reason(p, qty) {
  if (!p.active || p.left === 0) return 'Sold out'
  if (!open) return 'Ordering paused'
  if (!p.free && !user.adult) return 'Age check required'
  if (qty >= p.left || qty >= 999) return 'Quantity limit'
  if (projected < p.price) return 'Short by ' + money(p.price - projected)
  return ''
}
function controls(p) {
  const row = cart.find((i) => i.product === p.id),
    qty = row?.qty || 0
  const msg = row && p.price !== row.price ? 'Review new price' : reason(p, qty)
  return `<div class="control" data-control="${p.id}">
 ${qty ? `<div class="stepper"><button data-change="-1" aria-label="Remove one ${h(name(p))}">${icon('minus')}</button><strong>${qty}</strong><button data-change="1" aria-label="Add one ${h(name(p))}" ${msg ? 'disabled' : ''}>${icon('plus')}</button></div>` : msg ? '' : `<button data-change="1" class="btn" aria-label="Add ${h(name(p))}">${icon('plus')} Add</button>`}
 ${msg ? `<span class="limit">${msg}</span>` : ''}</div>`
}
function tile(p) {
  return `<article class="tile"><a href="${url('product/?id=' + p.id)}" data-item="${p.id}">
 ${art(p)}<div class="info"><h3>${h(name(p))}</h3><small>${h(p.unit)}</small></div>
 <strong>${money(p.price)}</strong></a>${controls(p)}</article>`
}
function browse() {
  const list = data.products.filter((p) => p.active)
  const categories = [...new Set(list.map((p) => p.category))].sort()
  return `<div class="sticky">${tracker(true)}</div>
 <div class="spread menu-title"><h1>Menu</h1>${link('basket/', 'Basket (' + count + ') ' + icon('next'), 'plain jump')}</div>
 <div class="search"><label class="input">${icon('search')}<input type="search" id="search" placeholder="Search drinks" aria-label="Search drinks" value="${h(filters.search)}"></label>
 <select id="category" aria-label="Choose category">${['Category', 'Water', 'South African collection', ...categories.filter((c) => c !== 'Water')].map((c, i) => `<option value="${i ? h(c) : ''}" ${filters.category === c ? 'selected' : ''}>${h(c)}</option>`).join('')}</select></div>
 <div class="filters">${[
   ['all', 'All'],
   ['within', 'Within balance'],
   ['free', 'Alcohol-free'],
 ]
   .map(([k, label]) => `<button data-filter="${k}" class="chip">${label}</button>`)
   .join('')}</div>
 <div class="spread"><h3 id="results"></h3><button class="plain" id="reset">Reset</button></div>
 <section class="grid" id="tiles"></section>`
}
function menuResults() {
  const query = norm(filters.search || '')
  const list = data.products.filter(
    (p) =>
      p.active &&
      (!filters.free || p.free) &&
      (!filters.within || (p.price <= projected && p.left)) &&
      (!filters.category || p.category === filters.category || p.keywords === filters.category) &&
      query
        .split(/\s+/)
        .every((s) => norm([p.brand, p.variant, p.category, p.keywords, p.unit].join(' ')).includes(s)),
  )
  for (const btn of $$('[data-filter]')) {
    const k = btn.dataset.filter
    btn.setAttribute('aria-pressed', k === 'all' ? !filters.free && !filters.within : !!filters[k])
  }
  const featured = !query && !filters.category && !filters.free && !filters.within
  $('#results').textContent = featured && list[0]?.featured ? 'Featured' : list.length + ' items'
  $('#tiles').innerHTML =
    list
      .map(
        (p, i) =>
          (featured && i && list[i - 1].featured && !p.featured
            ? '<h2 class="all">All drinks</h2>'
            : '') + tile(p),
      )
      .join('') || '<p class="card all">No matches. Reset the filters or try a different name.</p>'
  storage.setItem('md-menu', JSON.stringify(filters))
}
function filterEvents() {
  $('#search').oninput = (e) => {
    filters.search = e.target.value
    menuResults()
  }
  $('#category').onchange = (e) => {
    filters.category = e.target.value
    menuResults()
  }
  for (const button of $$('[data-filter]'))
    button.onclick = () => {
      const k = button.dataset.filter
      if (k === 'all') {
        filters.free = filters.within = false
      } else filters[k] = !filters[k]
      menuResults()
    }
  $('#reset').onclick = () => {
    Object.assign(filters, { category: '', search: '', free: false, within: false, y: 0 })
    $('#search').value = $('#category').value = ''
    menuResults()
  }
  menuResults()
}
function detail() {
  const p = products.get(id)
  if (!p) return empty('Product unavailable')
  return `${link('menu/', icon('back') + ' Back to menu', 'plain start')}
 <article class="card stack detail">${art(p)}
 <p class="eyebrow">${h(p.category)} · ${p.free ? 'Alcohol-free' : '18+'}</p>
 <h1>${h(name(p))}</h1><div class="spread"><p>${h(p.unit)}</p><h2>${money(p.price)}</h2></div>
 ${controls(p)}</article>${tracker(true)}${link('basket/', 'View basket ' + icon('arrow'), 'btn secondary')}`
}
function empty(title = 'Your basket is empty') {
  return `<section class="card stack"><h2>${title}</h2>${link('menu/', 'Browse drinks ' + icon('arrow'), 'btn')}</section>`
}
const row = (label, amount, cls = '') =>
  `<div class="spread ${cls}"><span>${h(label)}</span><b>${money(amount)}</b></div>`
function lines(items) {
  return items
    .map(
      (i) =>
        `<div class="spread line-item"><div><b>${i.qty} × ${h(i.name)}</b><small>${h(i.unit)} · ${money(i.price)} each</small></div><strong>${money(i.price * i.qty)}</strong></div>`,
    )
    .join('')
}
function basket(review = false) {
  if (!cart.length) return empty()
  const changed = cart.filter((i) => i.price !== i.p.price)
  const unavailable = cart.some((i) => i.qty > i.p.left || (!i.p.free && !user.adult))
  const blocked = changed.length || unavailable || projected < 0 || !open
  const preview = `<section class="card display"><h3>My VIP Table</h3><div>${cart.map((i) => `<figure>${art(i.p)}<figcaption>${i.qty} × ${h(name(i.p))}</figcaption></figure>`).join('')}</div></section>`
  const editItems = cart
    .map(
      (
        i,
      ) => `<div class="card basket-row"><div class="spread"><div><b>${h(name(i.p))}</b><small>${h(i.p.unit)} · ${money(i.price)} each</small></div><strong>${money(i.qty * i.price)}</strong></div>
 <div class="spread"><button class="plain" data-remove="${i.product}">Remove</button>${controls(i.p)}</div></div>`,
    )
    .join('')
  return `<div class="spread"><h1>${review ? 'Review order' : 'Basket'}</h1><b>VIP ${h(user.number)}</b></div>
 ${tracker()}
 ${changed.length ? `<div class="warning stack">${changed.map((i) => `<span>${h(name(i.p))} changed from ${money(i.price)} to ${money(i.p.price)} (${money(i.p.price - i.price)} difference).</span>`).join('')}<button id="prices" class="btn secondary">Update basket prices</button></div>` : ''}
 ${unavailable ? '<p class="warning">An item is unavailable in this quantity. Please edit the basket.</p>' : ''}
 ${
   review
     ? `<div class="card stack">${lines(cart.map((i) => ({ ...i, name: name(i.p), unit: i.p.unit })))}
 ${row('Order deduction', total, 'emphasis')}</div>`
     : preview + editItems + row('Basket total', total, 'emphasis')
 }
 ${
   review
     ? `<form id="confirm" class="stack"><div id="approval"></div><div role="alert"></div>
 <button class="btn" type="submit" ${blocked ? 'disabled' : ''}>${demo ? 'Confirm preview order' : session.challenge ? 'Get approval code' : 'Confirm order'} · ${money(total)}</button>
 </form>${link('basket/', icon('back') + ' Edit basket')}`
     : (blocked ? '' : link('review/', 'Review order · ' + money(total) + ' ' + icon('arrow'), 'btn')) +
       link('menu/', icon('back') + ' Back to menu')
 }`
}
function history() {
  const activity = param.has('activity')
  let day = ''
  const list = (activity ? data.ledger : data.orders)
    .map((o) => {
      const d = date(o.time || o.created)
      const title = day !== d ? '<h3 class="day">' + d + '</h3>' : ''
      day = d
      if (!activity) return title + orderRow(o)
      const entry = `<div><b>${h(o.kind)} ${o.order_id ? '· ' + ref(o.order_id) : ''}</b><small>${clock(o.time)} · ${h(o.reason)}</small></div><b>${money(o.amount)}</b>`
      return (
        title +
        (o.order_id
          ? link('receipt/?id=' + o.order_id, entry, 'spread card ledger')
          : '<div class="spread card ledger">' + entry + '</div>')
      )
    })
    .join('')
  return `<h1>History</h1><div class="filters switch">${link('history/', 'Orders', 'chip ' + (!activity ? 'selected' : ''))}${link('history/?activity=1', 'Balance activity', 'chip ' + (activity ? 'selected' : ''))}</div>
 ${list || '<p class="card">No orders yet.</p>'}`
}
function receipt() {
  const o = data.orders.find((o) => o.id === id)
  if (!o) return '<h2>Receipt unavailable</h2>' + link('history/', 'Back to history')
  const credit = data.ledger.find((e) => e.order_id === id && e.kind === 'Reversal')
  return `${link('history/', icon('back') + ' History', 'plain start')}${demo ? '<p class="eyebrow">Preview receipt · No real order</p>' : ''}
 <div class="spread"><h1>${ref(id)}</h1>${badge(o.status)}</div>
 <p>VIP ${h(o.number)} · ${stamp(o.created)}</p>
 <section class="card stack">${lines(o.items)}
 ${row('Order total', o.total, 'emphasis')}${row('Balance before', o.previous)}${row('Balance after', o.previous - o.total)}
 ${credit ? `<div class="warning">${row('Credited', credit.amount)}<small>${stamp(credit.time)} · ${h(credit.reason)}</small></div>` : ''}
 </section>
 <section class="card stack"><h2>Order status</h2>
 ${o.timeline.map((t) => `<div class="spread"><b class="line">${icon('check', 18)} ${h(t.status)}</b><small>${stamp(t.time)}</small></div>`).join('')}</section>
 ${link('account/?order=' + id, icon('help') + ' Get help with this order', 'btn secondary')}`
}
function account() {
  const order = data.orders.find((o) => o.id === Number(param.get('order')))
  return `<h1>Help &amp; account</h1>
 <div class="card stack"><h2>${h(user.name)}</h2><p>VIP ${h(user.number)} · ${h(user.package)}</p>
 ${
   demo
     ? '<p>These are fictional orders. You can review them in the staff preview in this tab.</p>'
     : `<p>${order ? 'Quote ' + ref(order.id) + ' when you call. ' : ''}Contact the organiser for order, access or service enquiries.</p>
 ${support(event, order ? ref(order.id) : '')}`
 }</div>
 <div class="card stack"><h3>${h(event.theme)}</h3><p>${date(event.date)} · ${h(event.venue)}, ${h(event.location)}</p>
 <p>Alcohol service is for adults aged 18 and over. Staff can request ID or decline service.</p>${link('menu/?water=1', icon('water') + ' Find water', 'btn secondary')}</div>
 <div class="card stack"><h3>Privacy</h3>${demo ? '<p>Only sample data is used here. Close this tab to clear the preview.</p>' : `<p>The organiser uses your details, orders and balance activity to verify access, fulfil orders and reconcile the event. Contact the organiser to request access or corrections. Sign out on shared devices.</p>`}</div>
 ${link('admin/', (demo ? 'Staff preview ' : 'Staff sign-in ') + icon('up'))}<button id="logout" class="btn secondary">${icon('exit')} ${demo ? 'Change sample table' : 'Sign out'}</button>`
}
function render() {
  const body = {
    vip: home,
    menu: browse,
    product: detail,
    basket,
    review: () => basket(true),
    history,
    receipt,
    account,
  }[page]()
  app.innerHTML = `<header class="mast"><div class="spread">${brand('vip/')}${link('account/', icon('user') + ' Help / Account', 'assist')}</div></header>
 <main class="wrap stack ${page === 'menu' ? 'wide' : ''}">${body}</main>${nav()}`
  if (page === 'menu') filterEvents()
  if (!demo && session.capabilities?.ordering !== true) {
    for (const b of $$('[data-change],[data-remove],#prices')) b.disabled = true
  }
  if ($('#logout')) $('#logout').onclick = () => logout().catch((e) => notify(failure(e)))
  if ($('#confirm')) confirmForm()
}
function redraw() {
  if (page === 'menu') {
    $('.sticky').innerHTML = tracker(true)
    $('.dock').outerHTML = nav()
    $('.jump').innerHTML = 'Basket (' + count + ') ' + icon('next')
    menuResults()
  } else render()
}
async function change(product, qty, refresh = false) {
  if (editing) {
    notify('Saving your basket. Please try again in a moment.')
    return
  }
  const before = cart.find((i) => i.product === product)?.qty
  const previous = data
  const version = user.version
  const price = products.get(product)?.price
  editing = true
  try {
    if (!refresh) {
      const basket = data.basket.filter((i) => i.product !== product)
      if (qty)
        basket.push({ product, qty, price: cart.find((i) => i.product === product)?.price || price })
      update({ basket: basket.sort((a, b) => a.product - b.product) })
      const focused = document.activeElement?.dataset.change
      redraw()
      if (focused)
        $(`[data-control="${product}"] [data-change="${focused}"]`)?.focus({ preventScroll: true })
    }
    const result = await api('basket', { product, qty, version, price, refresh })
    update(result)
    if (refresh) await reload()
    if (!refresh && !qty && before)
      notify('Removed ' + name(products.get(product)), () => change(product, before))
  } catch (e) {
    update(previous)
    try {
      await reload()
    } catch {
      redraw()
    }
    notify(failure(e))
  } finally {
    editing = false
  }
}
async function reload() {
  update(await api('state'))
  render()
}
function confirmForm() {
  const form = $('#confirm'),
    btn = $('button[type=submit]', form),
    alert = $('[role=alert]', form)
  const request = {
    version: user.version,
    available: user.available,
    key: crypto.randomUUID(),
    lines: cart.map((i) => [i.product, i.qty, i.price, name(i.p), i.p.unit, i.p.free]),
  }
  let waiting = false
  form.onsubmit = async (e) => {
    e.preventDefault()
    if (waiting) return
    waiting = true
    btn.disabled = true
    alert.textContent = ''
    let spend = false
    try {
      if (session.challenge && !request.challenge) {
        const result = await api('approval', request)
        request.challenge = result.challenge
        $('#approval').innerHTML =
          '<p>Enter the code sent to your verified contact for this order. Valid for five minutes.</p>' +
          otpField +
          '<button type="button" class="plain">Request a fresh code</button>'
        $('#approval button').onclick = () => location.reload()
        btn.textContent = 'Confirm order · ' + money(total)
        $('#approval input').focus()
        return
      }
      request.otp = $('#approval input')?.value
      spend = true
      storage.setItem('md-checking', request.key)
      btn.textContent = 'Checking your order…'
      const result = await api('submit', request)
      finish(result.id)
    } catch (e) {
      if (spend && (!e.status || e.status >= 500)) {
        checkPending()
        return
      }
      storage.removeItem('md-checking')
      if (e.status === 409) {
        await reload()
        notify(e.message)
      } else alert.textContent = failure(e)
      if (spend)
        btn.textContent = (demo ? 'Confirm preview order · ' : 'Confirm order · ') + money(total)
    } finally {
      if (!storage.getItem('md-checking')) {
        waiting = false
        btn.disabled = false
      }
    }
  }
}
function finish(order) {
  storage.removeItem('md-checking')
  location.replace(url('receipt/?id=' + order))
}
async function checkPending() {
  const key = storage.getItem('md-checking')
  app.innerHTML =
    '<main class="wrap stack"><h1>Checking your order</h1><p>Waiting for the event team’s server to confirm the result. No further action is needed.</p></main>'
  try {
    const { id } = await api('lookup', { key })
    if (id) return finish(id)
    storage.removeItem('md-checking')
    await reload()
    notify('No confirmed order found. Check History before trying again.')
  } catch {
    setTimeout(checkPending, 2500)
  }
}
export async function init() {
  if (storage.getItem('md-checking')) {
    checkPending()
    return
  }
  await reload()
  if (page === 'menu') {
    if (param.has('water')) window.history.replaceState(null, '', url('menu/'))
    if (filters.y) window.scrollTo(0, filters.y)
    addEventListener('pagehide', () =>
      storage.setItem('md-menu', JSON.stringify({ ...filters, y: window.scrollY })),
    )
  }
  app.addEventListener('click', (e) => {
    const b = e.target.closest('button')
    if (editing && e.target.closest('a')) {
      e.preventDefault()
      notify('Saving your basket. Please wait, then open the page again.')
      return
    }
    if (!b) return
    if (b.id === 'prices') return change(0, 0, true)
    if (b.dataset.remove) return change(+b.dataset.remove, 0)
    if (b.dataset.change) {
      const product = +b.closest('[data-control]').dataset.control
      const qty = (cart.find((i) => i.product === product)?.qty || 0) + Number(b.dataset.change)
      change(product, qty)
    }
  })
  if (['vip', 'history', 'receipt'].includes(page))
    setInterval(async () => {
      if (document.hidden || polling) return
      polling = true
      try {
        const next = await api('state')
        if (JSON.stringify(next) !== JSON.stringify(data)) {
          const y = scrollY,
            focus = document.activeElement?.getAttribute('href')
          update(next)
          render()
          if (focus)
            $$('a')
              .find((a) => a.href === focus)
              ?.focus({ preventScroll: true })
          window.scrollTo(0, y)
        }
      } catch {
        /* Keep the last confirmed view during a connection interruption. */
      } finally {
        polling = false
      }
    }, 8000)
}
