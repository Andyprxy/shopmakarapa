// Same-origin IndexedDB transactions serialize writes from the guest and VIP desk.
// A browser tab remembers only the selected guest, never an access code.
import { seed, run, migrateEventDay } from './preview.js'
const scope = 'md:vip-demo:3:' + new URL('../../', import.meta.url).pathname
const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel(scope) : null
if (channel) channel.onmessage = () => dispatchEvent(new Event('vip-update'))
let connection
function open() {
  return (connection ??= new Promise((resolve, reject) => {
    const opening = indexedDB.open(scope, 1)
    opening.onupgradeneeded = () => opening.result.createObjectStore('demo')
    opening.onsuccess = () => resolve(opening.result)
    opening.onerror = () => reject(opening.error)
  }))
}
export async function request(action, payload) {
  if (action === 'logout') return sessionStorage.removeItem(scope)
  const db = await open()
  const uid = Number(sessionStorage.getItem(scope))
  const write = ['reset', 'manage', 'submit', 'basket'].includes(action)
  return new Promise((resolve, reject) => {
    // Read, validate, update and persist one snapshot before reporting success.
    const tx = db.transaction('demo', 'readwrite')
    const store = tx.objectStore('demo')
    const load = store.get('event')
    let result, error
    load.onsuccess = () => {
      try {
        const event = action === 'reset' ? seed() : load.result || seed()
        const migrated = migrateEventDay(event)
        if (action !== 'reset') result = run(event, uid, action, payload)
        if (!load.result || migrated || write) store.put(event, 'event')
      } catch (e) {
        error = e
        tx.abort()
      }
    }
    tx.oncomplete = () => {
      if (action === 'login') sessionStorage.setItem(scope, result.uid)
      if (action === 'reset') sessionStorage.removeItem(scope)
      if (write) channel?.postMessage(action)
      resolve(result)
    }
    tx.onabort = () => reject(error || tx.error)
  })
}
