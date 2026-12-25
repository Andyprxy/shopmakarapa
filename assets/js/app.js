import {
  page,
  demo,
  storage,
  admin,
  session,
  api,
  url,
  app,
  link,
  brand,
  icon,
  local,
  h,
  $,
  onForm,
  showCode,
  go,
  support,
  otpField,
  failure,
} from './ui.js'
const query = new URLSearchParams(location.search)
const isLogin = page === '' || page === 'admin'
const next = () => (admin ? 'admin/' + session.staff.sections[0] + '/' : 'vip/')
function invitation() {
  const e = session.event,
    verify = page === 'verify',
    recovery = query.has('help') || !storage.getItem('md-verify')
  const date = local(e.date, { day: 'numeric', month: 'long', year: 'numeric' })
  const name = admin ? 'Staff name' : 'Registered name',
    code = admin ? 'Password' : 'Private code'
  const form = `<form id="access">
 <label>${name}<span class="input">${icon('user')}<input name="name" autocomplete="username" placeholder="${admin ? 'Enter your staff name' : 'Enter your full name'}" required maxlength="80"></span></label>
 <label>${code}<span class="input">${icon('lock')}<input name="code" type="password" id="code" autocomplete="current-password" placeholder="Enter your ${code.toLowerCase()}" required maxlength="150"><button type="button" id="reveal" aria-label="Show code">${icon('eye')}</button></span></label>
 ${admin ? otpField : ''}<div role="alert"></div>
 <button class="btn" type="submit">${admin ? 'Sign in' : session.challenge ? 'Continue' : 'Access my table'} ${icon('arrow', 22)}</button>
 </form>`
  const help = link('verify/?help=1', 'Trouble signing in?', 'trouble')
  const canSignIn = session.capabilities?.[admin ? 'staffAccess' : 'guestAccess'] === true
  const offline = `<h2>Access opens soon</h2><p>Table access is currently closed. For enquiries, contact the event team.</p>${support(e)}`
  const sample = demo
    ? `<h2>${admin ? 'Staff preview' : 'Your VIP table'}</h2>
 <p>${admin ? 'Explore the queue, packing lists and stock with fictional orders.' : 'Try the guest experience with a sample table. No real orders will be sent.'}</p>
 <form id="access">${admin ? '' : `<label>Sample table<select name="table">${session.tables.map((t) => `<option value="${t.id}">VIP ${h(t.number)} · ${h(t.name)}</option>`).join('')}</select></label>`}
 <div role="alert"></div>
 <button class="btn" type="submit">${admin ? 'Open staff preview' : 'Open my table'} ${icon('arrow', 22)}</button></form>
 ${link(admin ? '' : 'admin/', admin ? 'Guest preview' : 'Staff preview ' + icon('up', 17), 'trouble')}`
    : ''
  app.innerHTML = `<div class="invitation">
 <div class="night" aria-hidden="true"></div>
 <header>${brand()}${verify ? link('', icon('back') + (demo ? ' Back' : ' Sign in'), 'assist') : link('verify/?help=1', icon('help', 19) + ' Need help?', 'assist')}</header>
 <main>
 <section class="poster" aria-label="Event details">
 <p class="edition">${h(e.anniversary)}</p>
 <h1>MAKARAPA<br><span>DAY</span></h1>
 <p class="script">${h(e.theme)}</p>
 <div class="event"><div>${icon('calendar', 22)}<b>${h(date)}</b></div><div>${icon('pin', 22)}<div><b>${h(e.venue)}</b><small>${h(e.location)}</small></div></div></div>
 </section>
 <section class="access">
 <div class="eyebrow">${icon(admin ? 'lock' : 'crown', 21)} ${admin ? 'Event team' : 'VIP table access'}</div>
 ${
   verify
     ? recovery || demo || !canSignIn
       ? demo
         ? `<h2>Preview help</h2><p>Choose a sample table to explore the menu. Open the staff preview in this tab to see your sample orders. Closing this tab clears the preview.</p><button data-reset-preview class="btn secondary">Reset sample data</button>${link('', icon('back') + ' Back to preview', 'trouble')}`
         : `<h2>Get help</h2><p>Call the organiser to confirm your identity, recover access or update your verified contact.</p>
 ${support(e)}<p>Only the registered owner can use the table. Keep your private code to yourself.</p>${link('', icon('back') + ' Back to sign-in', 'trouble')}`
       : `<h2>Verify your table</h2><p>Enter the code sent to your verified contact. It expires in five minutes.</p><form id="access">${otpField}<div role="alert"></div><button type="submit" class="btn">Verify and sign in ${icon('arrow')}</button></form>${link('', 'Request another code', 'trouble')}`
     : demo
       ? sample
       : !canSignIn
         ? offline
         : `<h2>${admin ? 'Staff sign-in' : 'Welcome back'}</h2><p>${admin ? 'Use your team account and authenticator.' : 'Sign in to manage your VIP table.'}</p>${form}${help}`
 }
 </section></main>
 <footer><span>${demo ? icon('tab', 16) + ' Preview only' : icon('lock', 16) + ' Private access'}</span>${demo ? '<button data-reset-preview>Reset preview</button>' : link(admin ? '' : 'admin/', admin ? 'Guest sign-in' : 'Staff sign-in ' + icon('up', 16))}</footer></div>`
  for (const button of document.querySelectorAll('[data-reset-preview]'))
    button.onclick = async () => {
      await api('reset')
      for (const key of ['md-menu', 'md-checking', 'md-verify']) storage.removeItem(key)
      location.replace(url())
    }
  showCode()
  if ($('#access'))
    onForm($('#access'), async (fields) => {
      const result = await api(verify ? 'verify' : 'login', {
        ...fields,
        challenge: storage.getItem('md-verify'),
      })
      if (result.challenge) {
        storage.setItem('md-verify', result.challenge)
        go('verify/')
        return
      }
      for (const item of ['md-verify', 'md-checking', 'md-menu']) storage.removeItem(item)
      Object.assign(session, await api('session'))
      if (!session.signed)
        throw Object.assign(Error('Could not start a session. Check your browser cookie settings.'), {
          status: 403,
        })
      location.replace(url(next()))
    })
}
async function start() {
  try {
    Object.assign(session, await api('session'))
    if (isLogin || page === 'verify') {
      if (session.signed && !query.has('help')) location.replace(url(next()))
      else invitation()
    } else if (!session.signed) location.replace(url(admin ? 'admin/' : ''))
    else await (await import(admin ? './staff.js' : './guest.js')).init()
  } catch (e) {
    if (!demo && isLogin) {
      const { publicEvent } = await import('./config.js')
      Object.assign(session, { event: publicEvent, capabilities: {} })
      invitation()
      $('.access p').textContent =
        'The service is temporarily unavailable. Please try again later or contact the event team.'
      $('.access h2').textContent = 'Unable to connect'
      return
    }
    app.innerHTML = `<main class="wrap"><h1>Unable to open the portal</h1><p>${h(failure(e))}</p><button class="btn">Try again</button></main>`
    $('button').onclick = () => location.reload()
  }
}
window.addEventListener('pageshow', (e) => {
  if (e.persisted) location.reload()
})
start()
