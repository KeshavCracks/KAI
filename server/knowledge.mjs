import {evidence,isCurrent} from '../public/js/evidence.mjs';
const keyShape=/^gsk_[A-Za-z0-9_-]{20,120}$/;
const validModel=/^[\w][\w./:-]{0,80}$/;
const safeSystem='You are KAI, a wellness companion. Answer the question printed in the reviewed evidence. Use only its facts and caveats. No medical advice, diagnosis, symptom assessment, treatment, personalized targets, new numbers, URLs, or markdown. If the evidence is insufficient, say so. Do not imply you can see user records. ';
const nums=s=>s.match(/\b\d+(?:\.\d+)?\b/g)??[];
export function config(env=process.env){
 const provider=env.KAI_AI||'off';
 if(!['off','groq','ollama'].includes(provider))throw Error('KAI_AI must be off, groq or ollama.');
 const apiKey=provider==='groq'?env.GROQ_API_KEY??'':'';
 if(provider==='groq'&&!keyShape.test(apiKey))throw Error('Set a valid GROQ_API_KEY server-side or use KAI_AI=off.');
 const model=provider==='ollama'?(env.KAI_OLLAMA_MODEL??'qwen2.5:3b'):'openai/gpt-oss-20b';
 if(!validModel.test(model))throw Error('Invalid KAI_OLLAMA_MODEL.');
 return {provider,apiKey,model,boardContext:provider==='groq'&&env.KAI_GROQ_BOARD_CONTEXT==='on'};
}
export function select(plan,now=Date.now()){
 if(!isCurrent(now)||plan===null||typeof plan!=='object'||Object.keys(plan).sort().join(',')!=='depth,mode,topics'||!['brief','detail'].includes(plan.depth)||!['answer','relate'].includes(plan.mode))return null;
 const count=plan.mode==='answer'?1:2;
 if(!Array.isArray(plan.topics)||plan.topics.length!==count||new Set(plan.topics).size!==count||!plan.topics.every(id=>typeof id==='string'&&Object.hasOwn(evidence,id)))return null;
 const cards=plan.topics.map(id=>evidence[id]);
 if(cards.some(card=>card.bot!==cards[0].bot))return null;
 return cards;
}
export function createAnswer(settings,{fetcher=fetch,clock=Date.now,limit=12,pace=4000}={}){
 let day='',used=0,last=-Infinity;const cached=new Map();
 return async function answer(plan){
  if(settings.provider==='off')return [503,{error:'Model assistance is disabled.'}];
  const now=clock(),cards=select(plan,now);if(!cards)return [400,{error:'Choose a current reviewed topic.'}];
  const cacheKey=JSON.stringify(plan),cache=cached.get(cacheKey);if(cache&&now-cache.at<24*3600000)return [200,cache.value];
  const today=new Date(now).toISOString().slice(0,10);
  if(day!==today){day=today;used=0;}
  if(used>=limit||now-last<pace)return [429,{error:'Model limit reached. Showing reviewed notes instead.'}];
  used++;last=now;
  const detail=plan.depth==='detail',resultLimit=detail?1100:600;
  const messages=[{role:'system',content:safeSystem+(plan.mode==='relate'?'Compare the two reviewed topics only where supported. ':'')+(detail?'Up to four short sentences.':'Up to two short sentences.')},{role:'user',content:JSON.stringify(cards.map(({question,fact,caveat})=>({question,fact,caveat})))}];
  const local=settings.provider==='ollama';
  const body=local?{model:settings.model,messages,stream:false,options:{temperature:.1,num_ctx:4096,num_predict:detail?420:280}}:{model:settings.model,messages,temperature:.1,reasoning_effort:'low',max_completion_tokens:detail?420:280};
  const fallback=[502,{error:'Model unavailable or answer did not pass checks. Showing reviewed notes instead.'}];
  try{
   const res=await fetcher(local?'http://127.0.0.1:11434/api/chat':'https://api.groq.com/openai/v1/chat/completions',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json',...(!local?{Authorization:'Bearer '+settings.apiKey}:{})},body:JSON.stringify(body),signal:AbortSignal.timeout(local?30000:10000)});
   if(res.status===429)return [429,{error:'Provider rate limit reached. Showing reviewed notes instead.'}];
   if(!res.ok)return fallback;
   const out=await res.json(),choice=out.choices?.[0];
   if(local?out.done!==true||(out.done_reason&&out.done_reason!=='stop'):choice?.finish_reason!=='stop')return fallback;
   const raw=local?out.message?.content:choice.message?.content;
   if(typeof raw!=='string')return fallback;
   const text=raw.trim(),allowed=new Set(nums(cards.map(c=>c.fact+' '+c.caveat).join(' ')));
   if(!text||text.length>resultLimit||/https?:|www\.|[<>]|\b(?:diagnosed|you must take|mg per kg)\b/i.test(text)||nums(text).some(n=>!allowed.has(n)))return fallback;
   const value={text,model:settings.model,personalized:false};
   if(cached.size>=64)cached.delete(cached.keys().next().value);
   cached.set(cacheKey,{at:now,value});return [200,value];
  }catch{return fallback;}
 };
}
