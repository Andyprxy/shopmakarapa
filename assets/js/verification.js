import { turnstileSiteKey } from './config.js?v=advance1'
let loading
function load() {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  return loading ??= new Promise((resolve,reject)=>{
    const script = document.createElement('script')
    script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    const fail=()=>{
      clearTimeout(timer)
      script.remove()
      loading=null
      reject(Error('Security check unavailable. Please check your connection and retry.'))
    }
    const timer=setTimeout(fail,15000)
    script.onerror=fail
    script.onload=()=>{
      clearTimeout(timer)
      if (!window.turnstile) return fail()
      resolve(window.turnstile)
    }
    document.head.append(script)
  })
}
// Warm up the library only. Every submission still requires its own fresh proof.
document.addEventListener('focusin', e => {
  if (e.target.id === 'code' || e.target.closest('[data-add], [data-next]')) load().catch(() => {})
})
export async function verify(action) {
  const service=await load()
  const d=document.createElement('dialog')
  d.setAttribute('aria-label','Security check')
  d.innerHTML='<h2>Security check</h2><div class="verification"></div><button type="button" class="text">Cancel</button>'
  document.body.append(d)
  let id,timer
  try {
    d.showModal()
    return await new Promise((resolve,reject)=>{
      const fail=()=>reject(Error('Verification incomplete. Please try again.'))
      d.oncancel=fail
      d.querySelector('button').onclick=fail
      timer=setTimeout(fail,120000)
      id=service.render(d.querySelector('.verification'),{
        sitekey:turnstileSiteKey, action, size:'flexible', theme:'auto',
        callback:resolve,'expired-callback':fail,'timeout-callback':fail,
        'error-callback':()=>{fail();return true}
      })
    })
  } finally {
    clearTimeout(timer)
    if(id!=null)service.remove(id)
    d.close()
    d.remove()
  }
}
