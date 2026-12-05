let inflight;
const locked=fn=>globalThis.navigator?.locks?.request?navigator.locks.request('kai-owner-session',fn):fn();
export function resumeOwnerSession(){
 if(inflight)return inflight;
 inflight=locked(()=>fetch('/api/auth/refresh',{method:'POST',cache:'no-store',signal:AbortSignal.timeout(20000)})).then(r=>r.status).catch(()=>503).finally(()=>{inflight=null;});
 return inflight;
}
export const logoutOwner=()=>locked(()=>fetch('/api/auth/logout',{method:'POST',cache:'no-store',signal:AbortSignal.timeout(28000)}));
export async function authFetch(url,settings){
 const first=await fetch(url,settings);
 if(first.status!==401||document.documentElement.dataset.kaiAuth!=='required')return first;
 const status=await resumeOwnerSession();
 if(status===200)return fetch(url,settings);
 if(status===401)return first;
 return Response.json({error:'Session renewal is temporarily unavailable. Try again shortly.'},{status:503});
}
