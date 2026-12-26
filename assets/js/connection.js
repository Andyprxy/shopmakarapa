export const staff = document.body.dataset.page.startsWith('admin')
export const demo = window.mode === 'offline' || window.mode === 'test'
export const demoData = async () => (demo ? import('./preview.js') : null)
export async function api(action, data = {}) {
  if (window.mode === 'offline') return offline(action, data)
  if (!window.mode) throw Error('Site configuration unavailable. Reload the page.')
  const res = await fetch('/api/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...data, staff }),
    signal: AbortSignal.timeout(15000),
  })
  const body = await res.json()
  if (!res.ok) throw Object.assign(Error(body.error || 'Please try again.'), { status: res.status })
  return body
}
let connection
async function offline(action, d) {
  const { seed, simulate, staffCode, samples } = await demoData()
  const key = 'md26-' + (staff ? 'desk' : 'guest')
  if (action === 'logout') {
    sessionStorage.removeItem(key)
    return {}
  }
  if (action === 'login') {
    const who = staff
      ? d.code === staffCode && 'desk'
      : samples.find((t) => t.code === d.code.trim().toUpperCase())?.table
    if (!who) throw Error('Check your test code.')
    sessionStorage.setItem(key, who)
    return {}
  }
  const db = await (connection ??= new Promise((resolve, reject) => {
    const r = indexedDB.open('md26-vip-rehearsal', 1)
    r.onupgradeneeded = () => r.result.createObjectStore('state')
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  }))
  return new Promise((resolve, reject) => {
    const tx = db.transaction('state', 'readwrite')
    const store = tx.objectStore('state'),
      read = store.get('event')
    let result, error
    read.onsuccess = () => {
      try {
        const state = read.result || seed()
        result = simulate(state, sessionStorage.getItem(key), staff, action, d)
        if (!read.result || action !== 'session') store.put(state, 'event')
      } catch (e) {
        error = e
        tx.abort()
      }
    }
    tx.oncomplete = () => resolve(result)
    tx.onabort = () => reject(error || tx.error)
  })
}
