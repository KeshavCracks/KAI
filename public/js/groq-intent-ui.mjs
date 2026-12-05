import {canInterpret, validIntent} from './groq-intent.mjs?v=3';
import {authFetch} from './owner-session.mjs?v=1';
export const intentAvailable=document.documentElement.dataset.kaiGroqIntent==='on';
export function intentConsent(text){
 if(!intentAvailable||!canInterpret(text)||document.querySelector('[data-kai-intent-consent]'))return Promise.resolve(false);
 return new Promise(resolve=>{
  const dialog=document.createElement('dialog');dialog.dataset.kaiIntentConsent='';dialog.setAttribute('aria-labelledby','kai-intent-title');dialog.setAttribute('aria-describedby','kai-intent-explainer');
  dialog.innerHTML='<form method="dialog"><h2 id="kai-intent-title">Send this message to Groq?</h2><p id="kai-intent-explainer">KAI will send the text below and the current agent’s name to Groq. No chat history, attachments or saved records are included. Review the text for personal details before sending. This is only an interpretation; no entry will be added to your logs.</p><blockquote data-preview></blockquote><div class="chat-actions"><button class="chat-action" value="cancel" autofocus>Keep on this device</button><button class="chat-action primary" value="send">Send this message to Groq</button></div></form>';
  dialog.querySelector('[data-preview]').textContent=text;document.body.append(dialog);
  dialog.addEventListener('close',()=>{const consent=dialog.returnValue==='send';dialog.remove();resolve(consent);},{once:true});
  try{dialog.showModal();}catch{dialog.remove();resolve(false);}
 });
}
export async function askIntent(agent,message){
 const r=await authFetch('/api/intent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({agent,approved:true,message}),signal:AbortSignal.timeout(23000),cache:'no-store'});
 if(!r.ok)throw new Error(r.status===429?'limit':'unavailable');
 const result=await r.json();if(!validIntent(result))throw new Error('unavailable');return result;
}
const names={fitness:'Fitness',nutrition:'Nutrition',sleep:'Sleep & Recovery',skincare:'Skincare',overall:'Overall'};
const examples={fitness:'name the exercise and any sets, reps, load, or duration',nutrition:'name each food and the portions you know',sleep:'give the bed time, wake time and wake date',skincare:'say whether you mean your morning or evening routine',overall:'name the specialist and the date or goal you mean'};
export function intentReply({agent,intent}){
 const name=names[agent];
 if(intent==='log')return `Groq thinks you’re trying to record something in ${name}. To make a local draft, ${examples[agent]}. Nothing was logged.`;
 if(intent==='review')return `Groq thinks you’re asking to review a saved ${name} entry. Say which date, or say “latest” if you mean the newest entry. Groq didn’t see your records.`;
 if(intent==='plan')return `Groq thinks you’re asking for help making a ${name} plan. Tell KAI your goal and one constraint you want it to honor.`;
 if(intent==='learn')return `Groq thinks this is a general ${name} question. Try asking about one specific topic so KAI can check its reviewed sources.`;
 if(intent==='sensitive')return 'Groq didn’t interpret this as an everyday request. If it’s about a personal health concern, talk to a qualified clinician; if it might be urgent, seek urgent help. Nothing was logged.';
 return 'Groq couldn’t determine a clear intent. Are you trying to log something, review a saved entry, or ask a general question? Nothing was logged.';
}
export const intentFailure=e=>e?.message==='limit'?'The private Groq interpretation limit was reached. You can rephrase or keep using local tools.':'Groq interpretation is unavailable. You can rephrase or keep using local tools.';

export const conversationAvailable=document.documentElement.dataset.kaiGroqConversation==='on';
export async function askConversation(agent,message,history,context=[]){
 const r=await authFetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({agent,message,history,approved:true,...(context.length?{context}:{})}),signal:AbortSignal.timeout(26000),cache:'no-store'});
 if(!r.ok)throw new Error(r.status===429?'limit':'unavailable');
 const out=await r.json();if(typeof out.answer!=='string'||!out.answer||out.answer.length>720||!Array.isArray(out.sources)||out.sources.length>3||out.sources.some(s=>!s||typeof s.title!=='string'||typeof s.url!=='string'||!s.url.startsWith('https://')))throw new Error('unavailable');return out;
}
