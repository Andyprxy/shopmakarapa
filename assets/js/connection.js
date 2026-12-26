import {verify} from './verification.js?v=advance1'
import {webhooks} from './config.js?v=advance1'
export const staff = document.body.dataset.page.startsWith('admin')
export const demo=false
export const demoData=async()=>null
export async function api(action,data={}){
  const key='md26-web-'+(staff?'desk':'guest')
  const token=sessionStorage.getItem(key)
  if (token && !token.startsWith('v1.')) {
    sessionStorage.removeItem(key)
    if(action==='session') return {signed:false}
  }
  const read=action==='session'
  if(read && !token) return {signed:false}
  const endpoint = (staff ? '/admin' : '') + (read ? webhooks.GET : webhooks.POST)
  const proof = ['login','place'].includes(action) ? await verify((staff?'staff_':'guest_')+action) : undefined
  const response=await fetch(endpoint,{
    method:read?'GET':'POST',
    headers:read?{Authorization:'Bearer '+token}:{'Content-Type':'application/json'},
    body:read?undefined:JSON.stringify({action,data,staff,token,proof}),
    cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(45000)
  })
  if(!response.headers.get('content-type')?.includes('application/json'))
    throw Error('Please reload the page to renew access.')
  const result=await response.json()
  if(!response.ok || result.error) {
    if(result.status===401) sessionStorage.removeItem(key)
    throw Object.assign(Error(result.error||'Check the VIP connection.'),{status:result.status||response.status})
  }
  if (read || result.session) validateSession(read ? result : result.session)
  if(action==='login'){
    if(!result.token) throw Error('Login did not return a session.')
    sessionStorage.setItem(key,result.token)
  }
  if(action==='logout'||(read&&!result.signed)) sessionStorage.removeItem(key)
  return result
}
function validateSession(result) {
  if (typeof result.signed !== 'boolean' || result.unchanged ||
    (result.signed && (!Array.isArray(result.orders) || !Array.isArray(result.tables) ||
      !result.tables.length || (!staff && result.tables.length !== 1) ||
      !result.orders.every(o => /^MD-[0-9]{4,}$/.test(o.ref) && Array.isArray(o.lines) &&
        result.tables.some(t => t.table === o.table))))) {
    throw Error('Incomplete register. Refresh data.')
  }
}
