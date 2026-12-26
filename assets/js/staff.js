import { creditMeter } from './credit.js?v=credit1'
import {deskAlerts} from './desk-alerts.js?v=credit1'
import { api, demo } from './connection.js?v=credit1'
import {
  page,
  app,
  $,
  $$,
  h,
  url,
  link,
  icon,
  go,
  modal,
  empty,
  busy,
  status,
  norm,
  search,
  toast,
} from './ui.js?v=credit1'
import { packages, event, clock, money, stages } from './config.js?v=credit1'
import { totals, bottles, categories, menu } from './catalogue.js?v=credit1'
import { balance } from './model.js?v=credit1'
import { art } from './art.js?v=credit1'
import { orderLines, activity, shop } from './guest.js?v=credit1'
let area
const views = { overview: 'Overview', orders: 'Orders', tables: 'VIP tables', products: 'Product totals' }
const sum = (rows, fn) => rows.reduce((a, x) => a + fn(x), 0)
function exportRows(header, rows) {
  const csv = [header, ...rows]
    .map((row) =>
      row
        .map(
          (s) =>
            '"' +
            String(s)
              .replace(/^([=+@-])/, "'$1")
              .replaceAll('"', '""') +
            '"',
        )
        .join(','),
    )
    .join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' }))
  a.download = 'Makarapa-' + area + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
const table = (head, rows) =>
  rows.length
    ? `<div class="scroll"><table><thead><tr>${head.map((x) => `<th>${x}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`
    : empty('Nothing to show', 'New orders and matching records will appear here.', 'orders')
const orderTable = (rows) =>
  table(
    ['Order', 'Destination table', 'Drinks', 'Bottles', 'Total', 'Status', ''],
    rows.map(
      (o) => `<tr data-order="${o.ref}">
 <td><button class="ref">${o.ref}</button><small>${clock(o.at)} SAST</small></td>
 <td><b>VIP ${o.table}</b></td><td class="drinks">${o.lines
   .slice(0, 2)
   .map((l) => `<div>${l.qty} × ${h(l.name)}${l.unit === 'Bottle' ? '' : ' · ' + l.unit}</div>`)
   .join('')}${o.lines.length > 2 ? '<small>+' + (o.lines.length - 2) + ' more</small>' : ''}</td>
 <td>${bottles(o.lines)}</td><td><b>${money(o.total)}</b></td><td>${status(o.status)}${o.email === 'Attention' ? '<small class="warn">Email failed</small>' : ''}</td><td>${icon('next', 16)}</td></tr>`,
    ),
  )
export function init(s) {
  area = page.split('/')[1]
  document.body.className = 'management'
  let query = new URL(location.href).searchParams
  const find = (id) => s.tables.find((t) => t.table === id)
  app.innerHTML = `<header class="adminbar"><div>
    <a class="logotype" href="${url('admin/overview/')}"><img src="${url('assets/brand/mark.svg')}" alt="MD"><span>Makarapa Day<small>VIP ADMIN</small></span></a>
    <nav aria-label="Admin">${Object.entries(views)
      .map(
        ([key, title]) =>
          `<a href="${url('admin/' + key + '/')}" ${area === key ? 'aria-current="page"' : ''}>${icon(key, 19)} ${title} ${key === 'orders' ? '<span id="pending">' + 0 + '</span>' : ''}</a>`,
      )
      .join('')}</nav>
    <a class="guestlink" href="${url('')}">Guest view ${icon('up', 17)}</a>
  <button data-exit>Sign out</button></div></header>
<main class="desk">
 <header class="between"><div><small>MAKARAPA DAY &nbsp; / &nbsp; 28 DEC 2026</small><h1>${views[area]}</h1></div>
 <div class="actions">${demo ? '<span class="mode">Test mode</span>' : ''}<span class="monitor"><span id="sync" role="status"></span><button class="outline" id="reload">Refresh data</button><button class="outline" type="button" id="sound" aria-pressed="false">Enable sound</button></span><span id="state"></span><button class="outline" id="toggle"></button></div></header>
 <p class="warning" id="stale" hidden>Last loaded data · Read only until you refresh successfully.</p><div id="alerts"></div>
 <div id="filters"></div>
 <div id="body"></div><footer>Times in SAST · Refresh data to check for new orders</footer></main>`
  function view() {
    document.title = views[area] + ' · Makarapa Day VIP'
    document.body.dataset.page = 'admin/' + area
    $('.desk h1').textContent = views[area]
    for (const a of $$('.adminbar nav a')) {
      if (a.href === url('admin/' + area + '/')) a.setAttribute('aria-current','page')
      else a.removeAttribute('aria-current')
    }
    $('#filters').innerHTML = ` ${
   area === 'overview'
     ? ''
     : `<div class="toolbar">${search(area === 'products' ? 'Search products' : area === 'orders' ? 'Order, guest or table' : 'Guest or table')}
 <select aria-label="Filter results" id="filter">${(area === 'products' ? ['All categories', ...categories] : area === 'orders' ? ['All orders', 'Open orders', ...stages] : ['All packages', ...Object.keys(packages)]).map((x) => `<option>${x}</option>`).join('')}</select>
 <button class="outline" id="export">${icon('download', 17)} CSV</button></div>`
 }
`
    if ($('#search')) {
      $('#search').value = query.get('table') || ''
      $('#search').oninput = $('#filter').onchange = render
    }
    render()
    if (query.has('ref')) showOrder(query.get('ref'))
  }
  function route(target, push) {
    const key = Object.keys(views).find(k => url('admin/'+k+'/') === target.origin + target.pathname)
    if (!key) return false
    for (const d of $$('dialog')) d.close()
    if (push) history.pushState(null,'',target.href)
    area = key
    query = target.searchParams
    view()
    scrollTo(0,0)
    return true
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]')
    if (!a || a.target || a.hasAttribute('download') || e.defaultPrevented ||
        e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return
    if (route(new URL(a.href), true)) e.preventDefault()
  })
  window.addEventListener('popstate', () => route(new URL(location.href), false))
  function render() {
    const data = area === 'overview' ? chartData(s.orders) : null
    const all = s.orders,
      valid = all.filter((o) => o.status !== 'Cancelled'),
      products = totals(all)
    const open = valid.filter((o) => o.status !== 'Collected')
    const ready = open.filter((o) => o.status === 'Ready')
    const q = norm($('#search')?.value || ''),
      filter = $('#filter')?.value || ''
    const match = (v) => norm(v).includes(q)
    $('#state').innerHTML = status(s.closed ? 'Paused' : 'Open')
    $('#toggle').textContent = s.enabled ? 'Pause orders' : 'Enable orders'
    $('#alerts').innerHTML =
      (s.closed ? `<p class="warning">${s.closed}</p>` : '') +
      (all.some((o) => o.email === 'Attention')
        ? '<p class="warning">Email needs attention. Check failed orders and the mail queue.</p>'
        : '') +
      (s.delayed
        ? '<p class="warning">Email confirmations are delayed. Check the n8n email workflow.</p>'
        : '')
    let html = ''
    if (area === 'overview') {
      const owners=s.tables, orders=all, pending=open.length
      const allocated=sum(owners,t=>t.credit ?? packages[t.plan].credit)
      const used=sum(valid,o=>o.total), unused=owners.length-new Set(valid.map(o=>o.table)).size
      const shipped=valid.length-pending
  const kpis = [
    ['tables', 'Allocated credit', money(allocated), owners.length + ' VIP tables', 'admin/tables/'],
    ['graph', 'Total spent', money(used), 'Across ' + (owners.length - unused) + ' tables', 'admin/tables/'],
    ['tables', 'Balance left', money(allocated - used), unused + ' unused tables', 'admin/tables/'],
    [
      'orders',
      'Open orders',
      pending,
      ready.length + ' ready for collection',
      'admin/orders/',
    ],
  ]
  html = `
    <div class="metrics">${kpis.map(([ic, title, v, detail, to]) => link(to, `<div><span>${title}</span><strong>${v}</strong><small>${detail}</small></div><i>${icon(ic, 21)}</i>`, 'panel kpi')).join('')}</div>
    <div class="overview-grid">
      <section class="panel spend">
        <div class="panelhead"><h2>Credit spending</h2>
        <div class="event-time">${icon('time', 16)} SAST <b>${clock(data.eventTime)}</b></div></div>
        <div id="chart"></div>
      </section>
      <section class="panel rings"><div class="panelhead"><h2>Event progress</h2></div>
      ${[
        [used, allocated, 'Credit used', money(used) + ' of ' + money(allocated), '#2166df'],
        [
          owners.length - unused,
          owners.length,
          'Tables with orders',
          owners.length - unused + ' of ' + owners.length + ' tables',
          '#049e88',
        ],
        [
          shipped,
          shipped + pending,
          'Orders collected',
          shipped + ' of ' + (shipped + pending) + ' orders',
          '#8a61d7',
        ],
      ]
        .map(([n, max, title, sub, color]) => {
          const pc = max ? (n * 100) / max : 0
          return `<div class="ringrow"><div class="ring" style="--value:${pc}%;--hue:${color}"><b>${Math.round(pc)}%</b></div><div><b>${title}</b><small>${sub}</small></div></div>`
        })
        .join('')}</section>
<section class="panel"><div class="panelhead"><h2>Open orders</h2>${link('admin/orders/','View orders '+icon('next',16))}</div>
${open.slice(0,4).map(o=>`<button class="recent" data-order="${o.ref}"><span class="avatar">${h(find(o.table).name[0])}</span><span><b>${h(find(o.table).name)}</b><small>VIP ${o.table} · ${o.ref} · ${clock(o.at)}</small></span>${status(o.status)}<b>${money(o.total)}</b>${icon('next',16)}</button>`).join('')||'<p class="empty">All orders processed.</p>'}</section>
<section class="panel alerts"><div class="panelhead"><h2>Recently ordered</h2>${link('admin/products/','View totals '+icon('next',16))}</div>
${valid.flatMap(o=>o.lines.map(l=>({o,l}))).slice(0,4).map(({o,l})=>`<button class="recent" data-order="${o.ref}">${art(products.find(p=>p.id===l.id))}<span><b>${l.qty} × ${h(l.name)}</b><small>${l.unit} · ${o.ref} · ${clock(o.at)}</small></span><strong>VIP ${o.table}</strong></button>`).join('')||'<p class="empty">No items ordered yet.</p>'}</section></div>`
    } else if (area === 'products') {
      const rows = products.filter(
        (p) =>
          match(p.name + ' ' + p.unit + ' ' + p.category) &&
          (filter === 'All categories' || p.category === filter),
      )
      html = `<section><div class="sectionTitle"><h2>${rows.length} products &amp; servings</h2><small>Compared with the top item · Cancelled orders excluded</small></div>${table(
        ['Product', 'Category', 'Unit size', 'Price', 'Total ordered', 'Relative volume', 'Value'],
        rows.map(
          (p) =>
            `<tr><td><div class="inline">${art(p)}<b>${h(p.name)}</b></div></td><td>${p.category}</td><td>${p.unit}</td><td>${money(p.price)}</td><td><b>${p.qty}</b></td><td><progress aria-label="Relative volume" value="${p.qty}" max="${products[0].qty || 1}"></progress></td><td>${money(p.qty * p.price)}</td></tr>`,
        ),
      )}</section>`
      $('#export').onclick = () =>
        exportRows(
          ['ID', 'Product', 'Category', 'Unit', 'Price ZAR', 'Ordered', 'Total ZAR'],
          rows.map((p) => [p.id, p.name, p.category, p.unit, p.price, p.qty, p.price * p.qty]),
        )
    } else if (area === 'orders') {
      const rows = all.filter(
        (o) =>
          match(o.ref + ' VIP ' + o.table + ' ' + find(o.table).name) &&
          (filter === 'All orders' ||
            filter === o.status ||
            (filter === 'Open orders' && open.includes(o))),
      )
      html = `<section><div class="sectionTitle"><h2>${rows.length} orders</h2><small>Select an order to prepare or collect it</small></div>${orderTable(rows)}</section>`
      $('#export').onclick = () =>
        exportRows(
          ['Order', 'Table', 'Time', 'Status', 'Bottles', 'Order ZAR', 'Net ZAR', 'Items', 'Email status'],
          rows.map((o) => [
            o.ref,
            'VIP ' + o.table,
            clock(o.at),
            o.status,
            bottles(o.lines),
            o.total,
            o.status === 'Cancelled' ? 0 : o.total,
            o.lines.map((l) => l.qty + ' x ' + l.name + ' ' + l.unit).join(', '),
            o.email,
          ]),
        )
    } else {
      const rows = s.tables.filter(
        (t) => match('VIP ' + t.table + ' ' + t.name) && (filter === 'All packages' || t.plan === filter),
      )
      html = `<section><div class="sectionTitle"><h2>${rows.length} VIP tables</h2><small>Select a guest to manage service</small></div>
   ${table(
     ['Table', 'Guest', 'Seats', 'Credit', 'Used', 'Remaining', 'Service', ''],
     rows.map((t) => {
       const p = {...packages[t.plan],credit:t.credit ?? packages[t.plan].credit},
         left = balance(t, all)
       return `<tr data-table="${t.table}"><td><button class="ref">VIP ${t.table}</button></td><td>${h(t.name)}</td><td>${p.seats}</td><td>${money(p.credit)}</td><td>${money(p.credit - left)}</td><td><b>${money(left)}</b></td><td>${t.paused ? 'Paused' : p.credit ? 'Enabled' : 'Seating only'}</td><td>${icon('next', 16)}</td></tr>`
     }),
   )}</section>`
      $('#export').onclick = () =>
        exportRows(
          ['Table', 'Guest', 'Package', 'Prepaid ZAR', 'Remaining ZAR'],
          rows.map((t) => ['VIP ' + t.table, t.name, t.plan, t.credit ?? packages[t.plan].credit, balance(t, all)]),
        )
    }
    $('#pending').textContent=open.length
    $('#body').innerHTML = html
    if(data)bindChart(data)
  }
  const alerts = deskAlerts(s.orders, toast)
  const reload = $('#reload')
  let pending, stale = false
  function lock() {
    reload.disabled = !!pending
    $('#toggle').disabled = !!pending || stale
    $('#body').inert = !!pending
    $('#stale').hidden = !stale
  }
  function refresh(snapshot) {
    if (pending) return pending
    $('#sync').textContent = 'Loading…'
    pending = (snapshot ? Promise.resolve(snapshot) : api('session')).then(next => {
      if (!next.signed) return go('admin/')
      alerts.update(next.orders)
      s = next
      stale = false
      alerts.sync(true)
      render()
    }).catch(error => {
      stale = true
      alerts.sync(false)
      if (error.status === 401) go('admin/')
      else toast('Refresh failed. Last loaded data shown.')
    }).finally(() => { pending = null; lock() })
    lock()
    return pending
  }
  reload.onclick = () => refresh()
  function showOrder(ref) {
    const o = s.orders.find((o) => o.ref === ref)
    if (!o) return
    const i = stages.indexOf(o.status),
      t = find(o.table)
    const d =
      modal(`<div class="eyebrow">VIP ${t.table} / ${h(t.name)}</div><h2>${o.ref} &nbsp; ${status(o.status)}</h2>
   <p>${o.by} · ${clock(o.at)} SAST · Email ${o.email.toLowerCase()}</p>
   ${activity(o)}${orderLines(o.lines)}<div class="between total"><b>${i === 4 ? 'Credit returned' : 'Prepaid total'}</b><b>${money(o.total)}</b></div>
   ${o.reason ? `<p>${h(o.reason)}</p>` : ''}
   ${i === 1 ? `<p>Check each item as you pack it.</p>${o.lines.map((l) => `<label class="check"><input type="checkbox" name="packed" value="${l.id}">${l.qty} × ${h(l.name)} · ${l.unit}</label>`).join('')}` : ''}
   ${i === 2 ? `<label>Code on confirmation email<input id="pin" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="6 digits"></label>${o.lines.some((l) => l.alcohol) ? '<label class="check"><input type="checkbox" id="adult">I checked ID and verified the collector is 18+.</label>' : ''}` : ''}
   ${i < 3 ? `<button class="btn" id="advance">${['Start preparing', 'Mark ready', 'Confirm collection'][i]}</button><button class="text warn" id="cancel">Cancel and restore credit</button>` : ''}`)
    if (stale || pending) {
      for (const control of $$('button:not(.dismiss),input', d)) control.disabled = true
      return
    }
    if (i >= 3) return
    async function change(data) {
      const {session} = await api('update', { ref, ...data })
      d.close()
      await refresh(session)
      if (data.status === 'Preparing') showOrder(ref)
      else toast(o.ref + ' · ' + data.status)
    }
    const b = $('#advance', d)
    b.onclick = busy(b, () =>
      change({
        status: stages[i + 1],
        adult: !!$('#adult', d)?.checked,
        pin: $('#pin', d)?.value,
        packed: $$('input[name=packed]:checked', d).map((x) => x.value),
      }),
    )
    $('#cancel', d).onclick = () => {
      const c = modal(
        `<h2>Cancel ${ref}?</h2><p>${money(o.total)} will return to VIP ${o.table}.</p><label>Reason for guest<input id="reason" required maxlength="200"></label><button class="btn" id="restore">Cancel order</button>`,
      )
      const confirm = $('#restore', c)
      confirm.onclick = busy(confirm, async () => {
        await change({ status: 'Cancelled', reason: $('#reason', c).value })
        c.close()
      })
    }
  }
  function showTable(t) {
    const d =
      modal(`<div class="eyebrow">VIP ${t.table} · ${packages[t.plan].seats} seats</div><h2>${h(t.name)}</h2><p>${h(t.email)}</p><div class="between total">Available credit <b>${money(balance(t, s.orders))}</b></div>
   <button id="place" class="btn" ${s.closed || t.paused || balance(t, s.orders) < Math.min(...menu.map(p => p.price)) ? 'disabled' : ''}>Place order</button>
   ${link('admin/orders/?table=' + t.table, 'View orders', 'text')}<button class="text" id="pause">${t.paused ? 'Resume' : 'Pause'} table service</button>`)
    if (stale || pending) {
      $('#pause', d).disabled = $('#place', d).disabled = true
      return
    }
    const pause = $('#pause', d)
    pause.onclick = busy(pause, async () => {
      const {session} = await api('pause', { table: t.table, paused: !t.paused })
      d.close()
      await refresh(session)
    })
    $('#place', d).onclick = () => {
      d.close()
      const shopDialog = modal(
        `<h2>VIP ${t.table} · Desk order</h2>
        <div class="checkout-meter">${creditMeter()}</div>
        <span class="sr-credit" role="status" aria-atomic="true" data-credit-live></span>
        <div id="staffShop"></div>`,
      )
      shopDialog.className = 'wide'
      shop(s, t, $('#staffShop', shopDialog))
    }
  }
  $('#body').onclick = (e) => {
    const target = e.target.closest('[data-order],[data-table]')
    if (target?.dataset.order) showOrder(target.dataset.order)
    if (target?.dataset.table) showTable(find(target.dataset.table))
  }
  $('#toggle').onclick = () => {
    const enabled = !s.enabled
    const d = modal(
      `<h2>${enabled ? 'Enable' : 'Pause'} new orders?</h2><p>Existing orders and collections remain available.${enabled ? ' Guests can order immediately until you pause orders.' : ''}</p><button class="btn" id="ok">Confirm</button>`,
    )
    const ok = $('#ok', d)
    ok.onclick = busy(ok, async () => {
      const {session} = await api('toggle', { enabled })
      d.close()
      await refresh(session)
    })
  }
  alerts.sync(true)
  view()
}

function chartData(orders){
 const day=Date.parse(event.date+'T00:00:00+02:00'),hour=3600000
 const entries=orders.flatMap(o=>[{time:o.at,value:o.total},...(o.status==='Cancelled'?[{time:o.events.at(-1).at,value:-o.total}]:[])]).sort((a,b)=>a.time-b.time)
 const last=entries.at(-1)?.time ?? 0
 const eventTime=demo?Math.max(day+19*hour,last):Math.max(Date.now(),last)
 const start=Math.min(entries[0]?.time ?? eventTime,eventTime-hour)
 const stride=Math.max(hour,Math.ceil((eventTime-start)/24))
 const series=[]
 let i=0,used=0
 for(let time=start;;time=Math.min(time+stride,eventTime)){
  while(i<entries.length && entries[i].time<=time)used+=entries[i++].value
  series.push({time,used})
  if(time===eventTime)break
 }
 return {eventTime,series}
}
function bindChart(data) {
  const series = data.series
  const start = series[0].time
  const totals = series.map((p) => p.used)
  const high = Math.max(400, Math.ceil(Math.max(...totals) / 4000) * 4000)
  const label = (i) => {
    const at = series[i].time
    const day = new Date(at + 7200000).toISOString().slice(5,10)
    return (data.eventTime - start > 86400000 ? day.slice(3)+'/'+day.slice(0,2)+' ' : '') + clock(at)
  }
  const points = series.map(({ time, used }) => [
    (100 * (time - start)) / (data.eventTime - start),
    100 - (used * 100) / high,
  ])
  const n = series.length - 1
  const tick = (i) => {
    if (i === n || i === 0) return true
    return i % 2 === 0 && points[i][0] < 87
  }
  const trace = points.map(([x, y]) => x + ',' + y).join(' ')
  const moneyShort = (v) => (v >= 1000 ? 'R' + v / 1000 + 'k' : money(v))
  $('#chart').innerHTML =
    `<div class="chart-summary"><b>${money(totals[n])}</b><span>Cumulative spend</span></div>
    <div class="plot">
    ${[0, 1, 2, 3, 4].map((i) => `<div class="tick" style="bottom:${25 * i}%"><span>${moneyShort((high * i) / 4)}</span></div>`).join('')}
    <svg aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
      <defs><linearGradient x1="0" x2="0" y1="0" y2="1" id="blue"><stop stop-color="#307bea" stop-opacity=".27"/><stop offset="1" stop-color="#b6dbfc" stop-opacity=".08"/></linearGradient></defs>
      <polygon points="0,100 ${trace} 100,100" fill="url(#blue)"/>
      <polyline points="${trace}" fill="none" stroke="#1e68dd" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round"/>
    </svg>
    ${points
      .map(
        (
          [x, y],
          i,
        ) => `<button class="point" style="left:${x}%;top:${y}%" aria-label="${label(i)} · ${money(totals[i])}"><span>${label(i)} · ${money(totals[i])}</span></button>
      ${!tick(i) ? '' : `<small class="xlab ${i !== n && (i % 4 || x > 77) ? 'skip' : ''}" style="left:${x}%">${label(i)}</small>`}`,
      )
      .join('')}
    </div>`
}

