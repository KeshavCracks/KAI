// Opt-in browser-only records are scoped by the verified account when auth is enabled.
export const accountMode=document.documentElement.dataset.kaiAuth==='required';
const keyFor=key=>accountMode?`kai-account:${globalThis.kaiAccountScope||'unavailable'}:${key}`:key;
const snapshots=new Map(),previousWriteFailed=new Set();
function warn(kind){
 const id=kind==='conflict'?'kai-record-conflict':'kai-record-storage';
 if(document.getElementById(id))return;
 document.querySelector('#kai-record-conflict,#kai-record-storage')?.remove();
 const notice=document.createElement('aside');notice.id=id;notice.setAttribute('role','alert');
 Object.assign(notice.style,{position:'fixed',inset:'auto 12px 12px',margin:'0 auto',maxWidth:'540px',zIndex:'1000',padding:'12px 14px',border:'1px solid #aaa',background:'#fff',color:'#171717',borderRadius:'12px',boxShadow:'0 4px 28px #0003',font:'14px/1.5 system-ui,sans-serif'});
 notice.append(document.createTextNode(kind==='conflict'?'Another tab updated this data. This tab did not overwrite it. If you need your unsaved changes, copy them before reloading. ':'Browser storage is full or unavailable. Your new changes are in this tab only. The previous saved copy was not removed. Copy anything you need before reloading. '));
 const reload=document.createElement('button');reload.type='button';reload.textContent='Reload workspace';reload.style.textDecoration='underline';reload.addEventListener('click',()=>location.reload());notice.append(reload);
 document.body.append(notice);
}
function update(key,value){
 const id=keyFor(key);
 // Some forms turn browser saving off after a write error. That implicit fallback
 // must never turn the very next save into deletion of the last good copy.
 if(value===null&&previousWriteFailed.has(id)){warn('storage');throw new Error('The last saved copy is protected after a write failure.');}
 let current;
 try{current=localStorage.getItem(id);}catch(error){if(value!==null)previousWriteFailed.add(id);warn('storage');throw error;}
 if(snapshots.has(id)&&current!==snapshots.get(id)){
  if(current===value){snapshots.set(id,current);return;}
  warn('conflict');throw new Error('Browser storage was updated in another tab.');
 }
 try{if(value===null)localStorage.removeItem(id);else localStorage.setItem(id,value);}
 catch(error){if(value!==null)previousWriteFailed.add(id);warn('storage');throw error;}
 snapshots.set(id,value);previousWriteFailed.delete(id);
}
export const localRecords={
 getItem(key){const id=keyFor(key),value=localStorage.getItem(id);snapshots.set(id,value);return value;},
 setItem(key,value){update(key,String(value));},
 removeItem(key){update(key,null);}
};

// Setup is separate from daily records so a signed-in user can reopen a board
// without opting in to keeping its workout, meal, sleep or daily check-in log.
export const remembersSetup=document.documentElement.dataset.kaiLocal==='on'||accountMode&&/^[\w-]{43}$/.test(globalThis.kaiAccountScope??'');
export function readSetup(board){
 if(!remembersSetup)return null;
 try{const value=JSON.parse(localRecords.getItem('setup-v1:'+board));return value&&typeof value==='object'&&!Array.isArray(value)?value:null;}catch{return null;}
}
export function writeSetup(board,value){
 if(!remembersSetup)return false;
 try{if(value===null)localRecords.removeItem('setup-v1:'+board);else localRecords.setItem('setup-v1:'+board,JSON.stringify(value));return true;}catch{return false;}
}
