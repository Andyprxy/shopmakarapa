import { api, demo } from './connection.js'
import {
  page,
  app,
  $,
  $$,
  h,
  brand,
  link,
  icon,
  go,
  modal,
  empty,
  busy,
  status,
  listen,
  norm,
  search,
  toast,
} from './ui.js'
import { packages, event, clock, money, stages } from './config.js'
import { totals, bottles, categories } from './catalogue.js'
import { balance } from './model.js'
import { art } from './art.js'
import { orderLines, activity, shop } from './guest.js'
const area = page.split('/')[1]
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
  document.body.className = 'management'
  const query = new URL(location.href).searchParams
  const find = (id) => s.tables.find((t) => t.table === id)
  app.innerHTML = `<aside class="rail">${brand('admin/overview/')}<div class="eyebrow">Management</div><nav>${Object.entries(
    views,
  )
    .map(([id, name]) => link('admin/' + id + '/', icon(id, 19) + name, id === area ? 'selected' : ''))
    .join('')}</nav><button class="signout" data-exit>${icon('exit', 18)} Sign out</button></aside>
 <main class="desk">
 <header class="between"><div><small>MAKARAPA DAY &nbsp; / &nbsp; 28 DEC 2026</small><h1>${views[area]}</h1></div>
 <div class="actions">${demo ? '<span class="mode">Test mode</span>' : ''}<span id="state"></span><button class="outline" id="toggle"></button></div></header>
 <div id="alerts"></div>
 ${
   area === 'overview'
     ? ''
     : `<div class="toolbar">${search(area === 'products' ? 'Search products' : area === 'orders' ? 'Order, guest or table' : 'Guest or table')}
 <select aria-label="Filter results" id="filter">${(area === 'products' ? ['All categories', ...categories] : area === 'orders' ? ['All orders', 'Open orders', ...stages] : ['All packages', ...Object.keys(packages)]).map((x) => `<option>${x}</option>`).join('')}</select>
 <button class="outline" id="export">${icon('download', 17)} CSV</button></div>`
 }
 <div id="body"></div><footer>Times in SAST · Updates every 10 seconds</footer></main>`
  if ($('#search')) {
    $('#search').value = query.get('table') || ''
    $('#search').oninput = $('#filter').onchange = render
  }
  function render() {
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
      const metrics = [
        ['Open orders', open.length, 'orders', ready.length + ' ready for collection'],
        [
          'Bottles ordered',
          sum(valid, (o) => bottles(o.lines)),
          'menu',
          sum(valid, (o) => sum(o.lines, (l) => l.qty)) + ' total servings',
        ],
        [
          'Credit used',
          money(sum(valid, (o) => o.total)),
          'tables',
          valid.length + ' orders excluding cancellations',
        ],
        [
          'Tables served',
          new Set(valid.map((o) => o.table)).size + ' / ' + s.tables.length,
          'user',
          'Tables with orders',
        ],
      ]
      const max = products[0].qty || 1
      html = `<div class="metrics">${metrics.map(([label, value, id, note]) => `<section><div class="between">${label}${icon(id, 20)}</div><strong>${value}</strong><small>${note}</small></section>`).join('')}</div>
   <section><div class="sectionTitle"><h2>Recent orders</h2>${link('admin/orders/', 'View all ' + icon('arrow', 16))}</div>${orderTable(all.slice(0, 6))}</section>
   <div class="split"><section><div class="sectionTitle"><h2>Most ordered</h2>${link('admin/products/', 'All products ' + icon('arrow', 16))}</div>
   ${
     max && products[0].qty
       ? products
           .slice(0, 5)
           .filter((p) => p.qty)
           .map(
             (p) =>
               `<div class="ranking">${art(p)}<div><b>${h(p.name)}</b><small>${p.unit}</small><progress max="${max}" value="${p.qty}"></progress></div><strong>${p.qty}</strong></div>`,
           )
           .join('')
       : empty('No drinks ordered', '', 'menu')
   }</section>
   <section><div class="sectionTitle"><h2>Ready to collect</h2><b>${ready.length}</b></div>${ready.length ? ready.map((o) => `<button class="pickup" data-order="${o.ref}"><b>${o.ref}</b>VIP ${o.table}<span>${clock(o.events.at(-1).at)}</span>${icon('next', 16)}</button>`).join('') : empty('No collections waiting', '', 'ticket')}</section></div>`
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
       const p = packages[t.plan],
         left = balance(t, all)
       return `<tr data-table="${t.table}"><td><button class="ref">VIP ${t.table}</button></td><td>${h(t.name)}</td><td>${p.seats}</td><td>${money(p.credit)}</td><td>${money(p.credit - left)}</td><td><b>${money(left)}</b></td><td>${t.paused ? 'Paused' : p.credit ? 'Enabled' : 'Seating only'}</td><td>${icon('next', 16)}</td></tr>`
     }),
   )}</section>`
      $('#export').onclick = () =>
        exportRows(
          ['Table', 'Guest', 'Package', 'Prepaid ZAR', 'Remaining ZAR'],
          rows.map((t) => ['VIP ' + t.table, t.name, t.plan, packages[t.plan].credit, balance(t, all)]),
        )
    }
    $('#body').innerHTML = html
  }
  async function refresh() {
    const next = await api('session')
    if (!next.signed) return go('admin/')
    if (JSON.stringify(next) !== JSON.stringify(s)) {
      s = next
      render()
    }
  }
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
    if (i >= 3) return
    async function change(data) {
      await api('update', { ref, ...data })
      d.close()
      await refresh()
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
   <button id="place" class="btn" ${s.closed || t.paused || !balance(t, s.orders) ? 'disabled' : ''}>Place order</button>
   ${link('admin/orders/?table=' + t.table, 'View orders', 'text')}<button class="text" id="pause">${t.paused ? 'Resume' : 'Pause'} table service</button>`)
    const pause = $('#pause', d)
    pause.onclick = busy(pause, async () => {
      await api('pause', { table: t.table, paused: !t.paused })
      d.close()
      await refresh()
    })
    $('#place', d).onclick = () => {
      d.close()
      const shopDialog = modal(
        `<h2>VIP ${t.table} · ${money(balance(t, s.orders))} available</h2><div id="staffShop"></div>`,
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
      `<h2>${enabled ? 'Enable' : 'Pause'} new orders?</h2><p>Existing orders and collections remain available.${demo ? '' : ' Guests can only order on 28 December, SAST.'}</p><button class="btn" id="ok">Confirm</button>`,
    )
    const ok = $('#ok', d)
    ok.onclick = busy(ok, async () => {
      await api('toggle', { enabled })
      d.close()
      await refresh()
    })
  }
  render()
  listen(refresh)
  if (query.has('ref')) showOrder(query.get('ref'))
}
