import { creditMeter, updateCredit } from './credit.js?v=credit1'
import { api, demo } from './connection.js?v=credit1'
import {
  page, setPage,
  admin,
  app,
  $,
  $$,
  h,
  brand,
  link,
  icon,
  url,
  modal,
  empty,
  busy,
  status,
  storage,
  norm,
  search, toast,
} from './ui.js?v=credit1'
import { packages, event, clock, money, stages } from './config.js?v=credit1'
import { menu, categories, byId } from './catalogue.js?v=credit1'
import { balance, getLines, message } from './model.js?v=credit1'
import { art } from './art.js?v=credit1'
const cheapest = Math.min(...menu.map(p => p.price))
// One in-memory view per signed-in guest. The login POST already includes it.
// Never persist order details or collection codes in history or web storage.
const guestPages = {
  menu: 'Menu', basket: 'Basket', review: 'Review order', history: 'My orders',
  receipt: 'Receipt', account: 'My account',
}
let session, loaded, refreshing, placing = false
function remember(next) {
  session = next
  loaded = Date.now()
}

function navigate(target, push) {
  const name = Object.keys(guestPages).find(key => url(key + '/') === target.origin + target.pathname)
  if (!name) return false
  if (push) history.pushState(null, '', target.href)
  setPage(name)
  document.title = guestPages[name] + ' · Makarapa Day VIP'
  renderGuest(session)
  if (push) scrollTo(0, 0)
  // Recheck an older snapshot only on navigation, never on a timer or quantity edit.
  if (Date.now() - loaded >= 60000) refreshGuest()
  return true
}

async function refreshGuest() {
  if (refreshing || placing) return
  const previous = session
  refreshing = true
  try {
    const next = await api('session')
    if (session !== previous || placing) return
    if (!next.signed || next.tables[0].table !== previous.tables[0].table) {
      location.replace(url(''))
      return
    }
    remember(next)
    const checkout = page === 'review' || page === 'basket'
    const changed = previous.enabled !== next.enabled || previous.closed !== next.closed ||
      JSON.stringify(previous.tables) !== JSON.stringify(next.tables) ||
      balance(previous.tables[0], previous.orders) !== balance(next.tables[0], next.orders)
    if (changed || (!checkout && JSON.stringify(previous.orders) !== JSON.stringify(next.orders)))
      renderGuest(next)
    if (changed && checkout) toast('Table details changed. Please review your basket.')
  } catch (err) {
    if (err.status === 401) location.replace(url(''))
    else toast('Refresh failed. Showing the last loaded balance.')
  } finally {
    refreshing = false
  }
}

export function init(initial) {
  remember(initial)
  renderGuest(initial)
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]')
    if (!a || a.target || a.hasAttribute('download') || e.defaultPrevented ||
        e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    if (placing || navigate(new URL(a.href), true)) e.preventDefault()
  })
  window.addEventListener('popstate', () => {
    if (placing) return
    if (!navigate(new URL(location.href), false)) location.reload()
  })
}
const fine = 'Prices include VAT. Shots are 25 ml. Mixers are charged separately.'
const hint = 'Alcohol is for guests aged 18 and over. Please drink responsibly.'
export function orderLines(lines) {
  return lines
    .map(
      (l) =>
        `<div class="orderline">${art(byId.get(l.id))}<span>${l.qty} × ${h(l.name)}<small>${l.unit} · ${money(l.price)} each</small></span><b>${money(l.qty * l.price)}</b></div>`,
    )
    .join('')
}
export function activity(o) {
  return `<div class="activity">${o.events.map((e) => `<div><i></i>${e.status} <small>${clock(e.at)}</small></div>`).join('')}</div>`
}
function receipt(o, t) {
  if (!o) return empty('Order unavailable', 'Check the order reference.', 'ticket')
  const msg =
    o.status === 'Collected'
      ? 'Collected at the VIP bar.'
      : o.status === 'Cancelled'
        ? 'Credit restored. ' + o.reason
        : (o.status === 'Ready' ? 'Your order is ready.' : 'Wait until your order is ready.') +
          ' Present your confirmation email at the VIP bar. Bring ID for alcohol.'
  return `<div class="ticket"><div class="between"><h2>${o.ref}</h2>${status(o.status)}</div><p>VIP ${t.table} · ${event.dateLabel} · ${clock(o.at)}</p>
 ${o.pin ? `<section class="pass"><span class="eyebrow">Collection code</span><strong>${o.pin}</strong></section>` : ''}
 <p>${h(msg)}</p>
 ${o.status !== 'Collected' ? `<small>${demo ? 'Test mode · No email sent' : o.email === 'Attention' ? 'Email delayed. Please visit the VIP desk.' : 'Email ' + o.email.toLowerCase() + ' · ' + h(t.email)}</small>` : ''}
 ${demo && o.status !== 'Collected' ? `<button class="text" id="email">${icon('ticket', 17)} Preview email</button>` : ''}
 ${activity(o)}${orderLines(o.lines)}
 <div class="between total"><b>${o.status === 'Cancelled' ? 'Credit returned' : 'Prepaid total'}</b><b>${money(o.total)}</b></div><small>${o.by} · VAT included · No payment due</small></div>`
}
export function shop(s, t, root, mode = 'menu') {
  const scope = admin ? root.closest('dialog') : app
  const key = (admin ? 'staff-' : 'vip-') + t.table
  const state = JSON.parse(storage.getItem(key) || 'null') || { cart: {} }
  const available = balance(t, s.orders)
  const blocked = s.closed || (!s.enabled ? 'Ordering is paused. Please check back shortly.'
    : t.paused ? 'Service paused for this table. Please visit the VIP desk.'
    : !Number.isSafeInteger(available) || available <= 0 ? 'No drinks credit remaining.'
    : available < cheapest ? 'Your remaining credit is below the lowest menu price.' : '')
  let itemsInCart, cartTotal, quantity
  function measure() {
    itemsInCart = Object.keys(state.cart).length ? getLines(state.cart) : []
    cartTotal = itemsInCart.reduce((n, l) => n + l.price * l.qty, 0)
    quantity = itemsInCart.reduce((n, l) => n + l.qty, 0)
  }
  const exceeds = p => p.price > available - cartTotal
  const canAdd = p => !blocked && !exceeds(p) && (state.cart[p.id] || 0) < 999
  const canOrder = () => !blocked && cartTotal > 0 && cartTotal <= available
  const params = JSON.parse(storage.getItem(key + '-filter') || 'null') || {
    q: '',
    type: 'All drinks',
    unit: 'All servings',
  }
  function step(p) {
    const reason = blocked || (exceeds(p) ? 'Insufficient credit' : !canAdd(p) ? 'Quantity limit reached' : '')
    return `<div class="step">${state.cart[p.id] ? `<button data-less="${p.id}" aria-label="Remove one ${h(p.name)} ${p.unit}">${icon('minus', 17)}</button><b>${state.cart[p.id]}</b>` : ''}<button class="add" data-add="${p.id}" aria-label="Add ${h(p.name)} ${p.unit}${reason ? ' — ' + h(reason) : ''}" ${reason ? 'disabled title="' + h(reason) + '"' : ''}>${icon(reason ? 'lock' : 'plus', 19)}</button></div>`
  }
  function basket(review) {
    const items = itemsInCart,
      total = cartTotal
    return `<div class="between"><h2>${review ? 'Review order' : 'Your basket'}</h2><span class="count">${quantity}</span></div>
    ${
      !items.length
        ? empty('Your basket is empty', 'Use the + button to add drinks.') +
          (mode === 'menu' ? '' : link('menu/', 'Browse drinks', 'btn'))
        : `
    ${review ? orderLines(items) : items.map((l) => `<div class="basketline"><strong>${h(l.name)}</strong><small>${l.unit} · ${money(l.price)} each</small><div class="between">${step(l)}<b>${money(l.price * l.qty)}</b></div></div>`).join('')}
    <div class="summary"><div class="between">Available credit <b>${money(available)}</b></div><div class="between">Order total <b>${money(total)}</b></div>
    <div class="between total">${total > available ? 'Over by' : 'Credit after order'} <strong>${money(Math.abs(available - total))}</strong></div></div>
    ${blocked ? `<p class="warning">${h(blocked)}</p>` : total > available ? '<p class="warning">Reduce your basket to fit the available credit.</p>' : ''}
    ${
      review
        ? `<div class="collect"><b>${icon('pin', 17)} VIP bar collection · VIP ${t.table}</b><p>${h(t.name)} · ${h(t.email)}</p><small>${demo ? 'Test order. No email will be sent.' : 'We’ll email a collection code. Show it at the VIP bar when your order is ready.'}</small></div>
    ${items.some((l) => l.alcohol) ? `<label class="check"><input id="adult" type="checkbox"> ${admin ? 'Guest confirms they are 18 or older.' : 'I confirm I am 18 or older.'}</label>` : ''}<div role="alert"></div>`
        : ''
    }
    <button class="btn" data-next ${!canOrder() ? 'disabled' : ''}>${review ? 'Confirm prepaid order' : 'Review order'} ${icon('arrow', 18)}</button>
    ${review ? '<button class="text" data-edit>Edit basket</button>' : '<small class="note">Prepaid · Collect at the VIP bar</small>'}`
    }`
  }
  function checkout() {
    if (!state.key)
      state.key = crypto.randomUUID?.() || Array.from(crypto.getRandomValues(new Uint32Array(5))).join('-')
    storage.setItem(key, JSON.stringify(state))
    const button = $('[data-next]', root)
    button.onclick = busy(button, async () => {
      measure()
      if (!canOrder()) return draw()
      const adult = $('#adult', root)
      if (adult && !adult.checked) throw Error('Confirm age before placing this order.')
      const edit = $('[data-edit]', root)
      if (edit) edit.disabled = true
      placing = true
      const { ref, session: updated } = await api('place', {
        table: t.table,
        cart: state.cart,
        key: state.key,
        expected: cartTotal,
        adult: !!adult?.checked,
      }).catch(error => {
        if (error.status === 409) {
          const reload = document.createElement('button')
          reload.className = 'text'
          reload.textContent = 'Refresh balance and availability'
          reload.onclick = () => location.reload()
          button.replaceWith(reload)
        }
        throw error
      }).finally(() => {
        placing = false
        if (edit) edit.disabled = false
        if (!admin && location.pathname !== new URL(url('review/')).pathname)
          history.replaceState(null, '', url('review/'))
      })
      if (!ref) throw Error('Check your order history before retrying.')
      storage.removeItem(key)
      storage.removeItem(key + '-filter')
      if (!admin && updated) {
        remember(updated)
        history.replaceState(null, '', url('receipt/?ref=' + encodeURIComponent(ref)))
        navigate(new URL(location.href), false)
        scrollTo(0, 0)
        return
      }
      location.replace(url((admin ? 'admin/orders/' : 'receipt/') + '?ref=' + ref))
    })
  }
  function draw(changed) {
    measure()
    if (mode !== 'menu') {
      root.innerHTML = `<section class="panel">${basket(mode === 'review')}${admin && mode === 'basket' ? '<button class="text" data-edit>Back to menu</button>' : ''}</section>`
      if (mode === 'review' && quantity) checkout()
    } else {
      const q = norm(params.q)
      const products = menu.filter(
        (p) =>
          (params.type === 'All drinks' || params.type === p.category) &&
          (params.unit === 'All servings' || p.unit.startsWith(params.unit)) &&
          norm(p.name + ' ' + p.unit + ' ' + p.category).includes(q),
      )
      // Keep the bottle artwork mounted when just the quantity or credit changed.
      if (changed) {
        for (const card of $$('#grid [data-product]', root)) {
          const p = byId.get(card.dataset.product)
          const locked = exceeds(p)
          if (p.id !== changed && locked === card.classList.contains('over-credit')) continue
          card.classList.toggle('over-credit', locked)
          $('.step', card).outerHTML = step(p)
        }
      } else $('#grid', root).innerHTML =
        products
          .map(
            (p) => `<article data-product="${p.id}" class="product${exceeds(p) ? ' over-credit' : ''}">
     <div class="shelf" style="--tone:#${p.paper}">${art(p)}</div>
     <div class="caption"><small>${p.unit}</small><h3>${h(p.name)}</h3>
     <div class="between"><strong>${money(p.price)}</strong>${step(p)}</div></div></article>`,
          )
          .join('') || empty('No matching drinks', 'Try a different name or clear the filters.', 'search')
      $('#result', root).textContent =
        products.length +
        (products.length === 1 ? ' option' : ' options') +
        (!blocked && products.some(exceeds)
          ? ' · Locked items exceed your remaining credit.'
          : '')
      $('#sideBody', root).innerHTML = basket(false)
      const dock = $('#dock', root)
      dock.classList.toggle('with-items', quantity > 0)
      const button = $('[data-basket]', dock)
      button.disabled = !quantity
      button.innerHTML = icon('basket') + 'Basket (' + quantity + ') <b>' + money(cartTotal) + '</b>'
      $('#clear', root).hidden = !params.q && params.type === 'All drinks' && params.unit === 'All servings'
    }
    updateCredit(scope, t, available, cartTotal)
  }
  function filters() {
    root.innerHTML = `${blocked ? `<p class="warning">${h(blocked)}</p>` : ''}<section class="filters"><div class="between"><h2>Drinks menu</h2><div class="actions">${search('Search drinks')}<select id="serving" aria-label="Serving size">${['All servings', 'Bottle', 'Shot', 'Dash'].map((v) => `<option>${v}</option>`).join('')}</select></div></div>
   <div class="chips">${['All drinks', ...categories].map((c) => `<button data-filter="${c}" aria-pressed="${params.type === c}">${c}</button>`).join('')}</div></section>
   <div class="layout"><div><div class="result"><span id="result"></span> ${admin ? '' : '<button type="button" data-refresh>Refresh balance</button>'}<button id="clear">Clear filters</button></div><div class="grid" id="grid"></div><p class="fine">${fine} ${hint}</p></div>
   <aside class="panel" id="side">${creditMeter(true)}<div id="sideBody"></div></aside></div>
   <div id="dock">${creditMeter(true)}<button class="btn" data-basket></button></div>`
    $('#search', root).value = params.q
    $('#serving', root).value = params.unit
    $('#search', root).oninput = (e) => {
      params.q = e.target.value
      apply()
    }
    $('#serving', root).onchange = (e) => {
      params.unit = e.target.value
      apply()
    }
    $('#clear', root).onclick = () => {
      Object.assign(params, { q: '', type: 'All drinks', unit: 'All servings' })
      filters()
      apply()
    }
    $$('[data-filter]', root).forEach(
      (b) =>
        (b.onclick = () => {
          params.type = b.dataset.filter
          $$('[data-filter]', root).forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
          apply()
        }),
    )
  }
  function apply() {
    storage.setItem(key + '-filter', JSON.stringify(params))
    draw()
  }
  function switchTo(next) {
    if (!admin) return navigate(new URL(url(next + '/')), true)
    mode = next
    if (mode === 'menu') filters()
    draw()
    root.closest('dialog').scrollTop = 0
  }
  root.onclick = (e) => {
    const b = e.target.closest('button')
    if (!b || b.disabled || placing) return
    if (b.hasAttribute('data-refresh')) return location.reload()
    if (b.hasAttribute('data-edit')) return switchTo(admin ? 'menu' : 'basket')
    if (b.hasAttribute('data-basket')) return switchTo('basket')
    if (b.hasAttribute('data-next') && mode !== 'review') return canOrder() && switchTo('review')
    const fromSide = b.closest('#side')
    const id = b.dataset.less || b.dataset.add
    if (!id || !byId.has(id) || (b.dataset.add && !canAdd(byId.get(id)))) return
    const qty = (state.cart[id] || 0) + (b.dataset.less ? -1 : 1)
    if (qty > 0) state.cart[id] = qty
    else delete state.cart[id]
    delete state.key
    storage.setItem(key, JSON.stringify(state))
    draw(id)
    const focus = $(`[data-${b.dataset.less && qty ? 'less' : 'add'}="${id}"]`, fromSide || root)
    focus?.focus({ preventScroll: true })
    // Leave room for the sliding basket when a guest taps near the bottom edge.
    if (mode === 'menu' && b.dataset.add && quantity === 1 && $('#dock', root).offsetHeight)
      focus?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
  if (mode === 'menu') {
    filters()
    const current = $('[aria-pressed=true]', root)
    if (current) current.parentElement.scrollLeft = current.offsetLeft - 50
  }
  draw()
}
function renderGuest(s) {
  const query = new URL(location.href).searchParams
  const t = s.tables[0],
    plan = {...packages[t.plan],credit:t.credit ?? packages[t.plan].credit},
    available = balance(t, s.orders)
  const meter = creditMeter()
  const active =
    page === 'history' || page === 'receipt' ? 'history' : page === 'account' ? 'account' : 'menu'
  const nav = (to, id, label) => link(to + '/', icon(id, 18) + label, active === to ? 'selected' : '')
  function content() {
    const live = s.orders.find((o) => o.status === 'Ready')
    app.innerHTML = `<header class="top"><div class="wrap between">${brand()}<nav>${nav('menu', 'menu', 'Menu')}${nav('history', 'orders', 'My orders')}${nav('account', 'user', 'Account')}</nav>${link('account/', `<span class="avatar">${h(t.name[0])}</span><span>VIP ${t.table}<small>${demo ? 'Test mode' : plan.seats + ' seats'}</small></span>`, 'person')}</div></header>
  <main class="${page === 'menu' ? 'wrap' : 'narrow'}" id="main"></main>`
    const main = $('#main')
    main.insertAdjacentHTML('afterend','<span class="sr-credit" role="status" aria-atomic="true" data-credit-live></span>')
    if (page === 'menu') {
      main.innerHTML = `<section class="hero"><div><div class="eyebrow">${icon('crown', 18)}VIP ${t.table} &nbsp; / &nbsp; ${plan.seats} seats</div><h1>VIP BAR MENU</h1><p>${event.dateLabel} &nbsp; · &nbsp; Click &amp; collect</p></div>${meter}</section>
    ${live ? link('receipt/?ref=' + live.ref, icon('ticket') + live.ref + ' is ready for collection ' + icon('next'), 'ready') : ''}<div id="shop"></div>`
      shop(s, t, $('#shop'))
    } else if (page === 'basket' || page === 'review') {
      main.innerHTML = link('menu/', icon('back') + ' Back to menu', 'text') + '<div class="checkout-meter">' + meter + '</div><div id="shop"></div>'
      shop(s, t, $('#shop'), page)
    } else if (page === 'account') {
      main.innerHTML = `<h1>My account</h1><section class="panel"><div class="eyebrow">${icon('crown')}VIP ${t.table} / ${plan.seats} seats</div><h2>${h(t.name)}</h2><p>${h(t.email)}</p>
   ${meter}<div class="summary"><div class="between">Package price paid <b>${money(plan.ticket)}</b></div><div class="between">Included drinks credit <b>${money(plan.credit)}</b></div><div class="between">Used <b>${money(plan.credit - available)}</b></div><div class="between total">Prepaid balance <b>${money(available)}</b></div></div>
   <p>${event.dateLabel} · ${event.venue}</p><small>${hint}</small>${link('history/', 'View my orders', 'btn')}<button class="text" data-exit>${icon('exit')}Sign out</button></section>`
    } else if (page === 'receipt') {
      const o = s.orders.find((o) => o.ref === query.get('ref'))
      main.innerHTML =
        link('history/', icon('back') + ' My orders', 'text') +
        receipt(o, t) + meter +
        link('menu/', 'Back to menu', 'btn')
      if ($('#email'))
        $('#email').onclick = () => {
          const d = modal('<h3>Confirmation preview</h3><div id="mail"></div>')
          $('#mail', d).innerHTML = message(o, t).html
        }
    } else {
      main.innerHTML =
        `<h1>My orders</h1>${meter}<p>VIP ${t.table} · ${money(available)} prepaid balance</p>` +
        (s.orders
          .map((o) =>
            link(
              'receipt/?ref=' + o.ref,
              `<div class="between"><b>${o.ref} · ${clock(o.at)}</b>${status(o.status)}</div><p>${h(o.lines.map((l) => l.qty + ' × ' + l.name).join(', '))}</p><div class="between"><b>${money(o.total)}</b>${icon('next')}</div>`,
              'panel order',
            ),
          )
          .join('') ||
          empty('No orders yet', 'Confirmed orders and collection codes will appear here.', 'orders')) +
        link('menu/', 'Browse drinks', 'btn')
    }
  }
  if (page === 'product') return location.replace(url('menu/'))
  content()
  if (['history','receipt','account'].includes(page)) {
    const saved = JSON.parse(storage.getItem('vip-' + t.table) || 'null')?.cart
    const total = saved && Object.keys(saved).length
      ? getLines(saved).reduce((n, item) => n + item.price * item.qty, 0) : 0
    updateCredit(app, t, available, total)
    const button = document.createElement('button')
    button.className = 'text'
    button.textContent = 'Refresh data'
    button.onclick = () => location.reload()
    $('#main').prepend(button)
  }
}
