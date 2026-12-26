import {webhooks} from './config.js'
export const staff = document.body.dataset.page.startsWith('admin')
export const demo=false
export const demoData=async()=>null
let cached, owner, revision
export async function api(action,data={}){
  const key='md26-web-'+(staff?'desk':'guest')
  const token=sessionStorage.getItem(key)
  const read=action==='session'
  if(read && !token) return {signed:false}
  const rev = read && token === owner && cached && revision
  const endpoint = read ? webhooks.GET + (rev ? '?rev=' + encodeURIComponent(rev) : '') : webhooks.POST
  const response=await fetch(endpoint,{
    method:read?'GET':'POST',
    headers:read?{Authorization:'Bearer '+token}:{'Content-Type':'application/json'},
    body:read?undefined:JSON.stringify({action,data,staff,token}),
    cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(30000)
  })
  const result=await response.json()
  if(!response.ok || result.error) {
    if(result.status===401) sessionStorage.removeItem(key)
    throw Object.assign(Error(result.error||'Check the VIP connection.'),{status:result.status||response.status})
  }
  if (read) {
    if (result.unchanged && rev && rev === result.revision) return cached
    if (result.signed && (!Array.isArray(result.orders) || !Array.isArray(result.tables))) {
      cached = null
      throw Error('Incomplete session response.')
    }
    revision = result.revision
    delete result.revision
    owner = token
    cached = result
  }
  if(action==='login'){
    if(!result.token) throw Error('Login did not return a session.')
    sessionStorage.setItem(key,result.token)
  }
  if(action==='logout'||(read&&!result.signed)) sessionStorage.removeItem(key)
  return result
}
