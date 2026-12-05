// Retrieval over the signed-in browser's confirmed records. Never read auth, raw
// storage, unsaved editors, attachments or the application's synchronized memory.
import {localRecords,remembersSetup} from './account-storage.js?v=4';
import {keyForDate,offset} from './daily-data.js?v=5';
import {fitnessGroqFacts} from './fitness-dashboard.js?v=16';
import {nutritionGroqFacts} from './coach.js?v=16';
import {dailyGroqFacts} from './daily.js?v=13';
import {privateContextText,validBoardContext} from './groq-intent.mjs?v=3';
const key='groq-board-context-v1';
const available=remembersSetup&&document.documentElement.dataset.kaiGroqBoardContext==='on';
let enabled=available,seq=0;
function load(){try{enabled=available&&localRecords.getItem(key)!=='off';}catch{enabled=false;}}
load();
export const contextEnabled=()=>enabled;
export const contextRevision=()=>seq;
export const contextCopy='Send goes directly to Groq. It uses recent messages, relevant KAI sources and, when on, selected details from your confirmed boards. Login details, attachments and drafts are not shared.';
export function toggleBoardContext(){
 if(!available)return;
 const want=!enabled;try{localRecords.setItem(key,want?'on':'off');}catch{if(want)return;}
 enabled=want;seq++;document.dispatchEvent(new Event('kai:groq-context'));
}
addEventListener('storage',e=>{if(e.key?.endsWith(':'+key)||e.key===null){load();seq++;document.dispatchEvent(new Event('kai:groq-context'));}});
const labels={fitness:/\b(?:fitness|workout|train\w*|lift\w*|exercise\w*|reps|sets|gym|calves|cardio|steps|body weight|height)\b/i,nutrition:/\b(?:nutrition|meal\w*|food|protein|calorie\w*|macros?|eat\w*|ate|roti\w*|diet|carbs?)\b/i,sleep:/\b(?:sleep\w*|slept|bedtime|wake|rested|in bed|wind.down)\b/i,skincare:/\b(?:skincare|skin care|cleanser|serum|sunscreen|moisturi[sz]er|skin routine|am routine|pm routine)\b/i,overall:/\b(?:overall|energy|check.in|focus today)\b/i};
const full=/\b(?:about me|my boards|all (?:my|the) (?:boards|logs|records)|my (?:week|goals|progress|profile)|weekly plan|plan my week|all my data)\b/i;
const personal=/\b(?:my|mine|last|latest|yesterday|today|logged|recorded|saved|me|i|we|based on|progress|how much|did i|do i)\b/i;
const follow=/^(?:and\b|what about\b|why\b|how about\b|yes\b|no\b|only\b|then\b|(?:can|should) (?:you|i)\b.*\b(?:it|that)\b)/i;
const greeting=/^(?:h+i+|he+y+|hello+|yo+|heya|thanks|thank you|ok(?:ay)?)[!?.\s]*$/i;
const plain=x=>{const t=typeof x==='string'?x.trim().replace(/\s+/g,' '):'';return !t||privateContextText(t)?'':t.slice(0,54);};
const val=(x,options)=>options.includes(String(x))?String(x):'';
const num=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max?String(Math.round(x*10)/10):'';
const withVal=(label,value)=>value?`${label} ${value}`:'';
const time=t=>typeof t==='string'&&/^\d\d:\d\d$/.test(t)?t:'';
const dateText=(text,today)=>{const iso=text.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];if(iso)return iso;if(/\byesterday\b/i.test(text))return offset(today,-1);if(/\btoday\b/i.test(text))return today;return null;};
const recentUser=(history)=>history.filter(r=>r.role==='user').at(-1)?.text??'';
export function getBoardContext(agent,message,history){
 if(!enabled||greeting.test(message.trim()))return [];
 const hint=follow.test(message)?`${message} ${recentUser(history)}`:message;
 if(!personal.test(hint)&&!full.test(hint)&&!Object.values(labels).some(re=>re.test(hint)))return [];
 const today=keyForDate(),requested=dateText(message,today)??(follow.test(message)?dateText(recentUser(history),today):null);
 const wants=full.test(hint)?Object.keys(labels):[...new Set([agent,...Object.keys(labels).filter(k=>labels[k].test(hint))])];
 const detail=personal.test(hint)||full.test(hint)||!!requested;
 const rows=[];
 function add(kind,...bits){const row={kind,detail:bits.filter(Boolean).join('; ').slice(0,420).trim()};if(row.detail&&validBoardContext([row]))rows.push(row);}
 const facts=wants.some(k=>['sleep','skincare','overall'].includes(k))?dailyGroqFacts(requested):null;
 for(const kind of wants){
  if(kind==='fitness'){
   const f=fitnessGroqFacts(requested,!!requested),p=f.profile,e=f.entry;
   const measurements=/\b(?:weight|height|baseline|profile)\b/i.test(hint);
   const lifts=(e?.items??[]).filter(x=>plain(x.name)).map(x=>[plain(x.name),withVal('sets',num(x.sets,1,50)),withVal('reps',num(x.reps,1,500)),withVal('kg',num(x.load,0,1000))].filter(Boolean).join(' ')).filter(Boolean).join(', ');
   add(kind,p&&withVal('goal',val(p.goal,['cut','maintain','gain','performance'])),p&&withVal('experience',val(p.experience,['new','some','regular'])),p&&withVal('training space',val(p.gear,['gym','home','mixed'])),p&&withVal('days available',val(p.days,['2','3','4','5+'])),measurements&&p&&withVal('setup height cm',num(p.height,100,245)),measurements&&p&&withVal('setup weight kg',num(p.weight,30,350)),detail&&`${f.last7} workouts logged in last 7 days`,detail&&f.date&&(e?`${f.date}: ${e.worked===true?'workout logged':e.worked===false?'rest day logged':'readings only'}`:`${f.date}: no saved entry`),detail&&e&&withVal('exercises',lifts),detail&&e&&withVal('steps',num(e.steps,0,120000)),detail&&measurements&&e&&withVal('logged weight kg',num(e.weight,30,350)));
  }else if(kind==='nutrition'){
   const f=nutritionGroqFacts(requested),p=f.profile,a=f.totals;
   const items=f.items.filter(i=>plain(i.name)).map(i=>[plain(i.name),num(i.grams,0,4000),val(i.unit,['g','ml','serving'])].filter(Boolean).join(' ')).filter(Boolean).join(', ');
   add(kind,p&&withVal('goal',val(p.phase,['cut','maintain','gain','performance'])),p&&withVal('mode',val(p.mode,['track','estimate'])),p&&withVal('training',val(p.training,['strength','endurance','general'])),detail&&f.targets&&`board estimate ${f.targets.energy} kcal, ${f.targets.protein} g protein per day, not a prescription`,detail&&f.date&&(a?`${f.date}: ${f.count} meal entries, ${Math.round(a.kcal)} kcal and ${Math.round(a.protein)} g protein logged`:`${f.date}: no saved meals`),detail&&a&&withVal('selected logged items',items));
  }else if(kind==='sleep'){
   const f=facts.sleep,p=f.plan,e=f.entry;
   add(kind,p&&time(p.bed)&&time(p.wake)&&`planned ${p.bed} to ${p.wake}`,detail&&f.date&&(e&&num(e.minutes,1,1440)?`${f.date} wake date: ${e.minutes} minutes in bed, ${time(e.bed)} to ${time(e.wake)}, ${val(e.rested,['low','some','high'])||'restfulness not logged'}`:`${f.date}: no saved sleep check-in`),detail&&f.averageMinutes!=null&&`${f.averageMinutes} minutes in bed average across ${f.sampleCount} check-ins in last 7 days`,detail&&p&&withVal('wind-down steps',p.steps?.slice(0,3).map(plain).filter(Boolean).join(', ')));
  }else if(kind==='skincare'){
   const {am,pm}=facts.skincare;
   add(kind,am&&`${am.length} planned morning steps`,pm&&`${pm.length} planned evening steps`,detail&&am&&withVal('morning',am.slice(0,4).map(plain).filter(Boolean).join(', ')),detail&&pm&&withVal('evening',pm.slice(0,4).map(plain).filter(Boolean).join(', ')));
  }else{
   const {date,checkin:c}=facts.overall;
   if(detail&&date)add(kind,c?`${date}: energy ${val(c.energy,['low','okay','good'])||'not set'}, focus ${val(c.focus,['fitness','nutrition','skincare','sleep','none'])||'not set'}`:`${date}: no saved Overall check-in`);
  }
 }
 return validBoardContext(rows)?rows:[];
}
