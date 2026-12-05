import {remembersSetup} from './account-storage.js?v=4';
import {icon} from './icons.js?v=2';
import {keyForDate as today,offset,dayName,localState,sleepData,durationText,elapsed} from './daily-data.js?v=5';
import {nutritionDayForFitness} from './coach.js?v=16';
import {fitnessDailyStatus} from './fitness-dashboard.js?v=16';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const skin=localState('kai-skin-routine-v1',()=>({plan:null,keep:false}),{board:'skincare',fields:['plan']});
const overall=localState('kai-overall-checkin-v1',()=>({answers:{},share:{},keep:false}),{board:'overall',fields:['share']});
const sleep=sleepData;
const btn=(cmd,name,kind='',glyph='',pressed=null)=>`<button type="button" class="dy-btn ${kind}" data-dy="${cmd}" ${pressed===null?'':`aria-pressed="${pressed}"`}>${glyph?icon(glyph,16):''}${name}</button>`;
const link=(bot,label)=>`<button type="button" class="dy-btn soft" data-bot="${bot}">${label} ${icon('arrow',15)}</button>`;
const submit=(name)=>`<button class="dy-btn primary" type="submit">${name} ${icon('check',16)}</button>`;
const week=(day)=>Array.from({length:7},(_,i)=>offset(day,i-6));
const hero=(bot,tag,title,sub)=>`<header class="dy-hero"><div><span class="dy-kicker">${tag}</span><h2 data-dy-title tabindex="-1">${title}</h2><p>${sub}</p></div><img src="./assets/bots/${bot}.webp" alt="" width="144" height="144"></header>`;
const box=(tag,title,body,classes='')=>`<article class="dy-box ${classes}"><span class="dy-kicker">${tag}</span><h3>${title}</h3>${body}</article>`;
const check=(name,label,on)=>`<label class="dy-check"><input type="checkbox" name="${name}" ${on?'checked':''}> <span>${label}</span></label>`;
const timeField=(name,label,val)=>`<label class="dy-field">${label}<input type="time" name="${name}" value="${esc(val)}" required></label>`;
const textLines=(name,label,val)=>`<label class="dy-field">${label}<textarea name="${name}" rows="3" maxlength="480" placeholder="One step per line">${esc(val?.join('\n'))}</textarea></label>`;
const list=rows=>`<ol class="dy-steps">${rows.map((s,i)=>`<li><span>${String(i+1).padStart(2,'0')}</span><strong>${esc(s)}</strong></li>`).join('')}</ol>`;
const cleanLines=x=>String(x??'').split('\n').map(s=>s.trim()).filter(Boolean).slice(0,12);
const localNotice=store=>`<p class="dy-local">${icon('lock',13)} ${store.value.keep?'Remembered in this browser only.':remembersSetup?'Setup and preferences stay in this browser. Daily entries stay in this tab unless you turn on browser storage.':'Tab only by default. Refresh clears entries unless you turn on browser storage.'} No cloud sync.</p>`;
const state={skincare:{view:'home',period:'am'},sleep:{view:'home',day:null},overall:{view:'home'}};
const specialists={fitness:['Fitness','dumbbell'],nutrition:['Nutrition','leaf'],skincare:['Skincare','spark'],sleep:['Sleep','moon']};
const feelings={low:'Low energy',okay:'Doing okay',good:'Feeling good'};
const rested={low:'Not rested',some:'Somewhat rested',high:'Well rested'};
const openHelp=`<p class="dy-mute">This planner doesn't assess reactions. Seek medical advice for persistent or worsening symptoms. For trouble breathing or sudden swelling of the lips or tongue, seek emergency help now.</p><p class="dy-mute"><a href="https://www.nhs.uk/conditions/anaphylaxis/" target="_blank" rel="noopener noreferrer">NHS: signs of a serious reaction</a></p>`;
function skincare(s){
 const p=skin.value.plan;
 if(s.view==='help')return hero('skincare','SKINCARE / SAFETY','Looking for help with a reaction?',"KAI doesn’t diagnose skin conditions.")+box('SAFETY','Get human help',openHelp+btn('home','Back to routine'));
 if(!p||s.view==='edit')return hero('skincare','SKINCARE / ROUTINE STUDIO',p?'Edit your routine.':'A routine of your own.','A simple place for the products and steps you already use.')+`<form class="dy-box" data-dy-form="skin"><span class="dy-kicker">${p?'EDIT YOUR PLAN':'QUICK SETUP'}</span><h3>What’s in your routine?</h3><p>Add only the steps you already use. Leave a routine blank if you don’t have one.</p><div class="dy-grid">${textLines('am','Morning steps',p?.am)}${textLines('pm','Evening steps',p?.pm)}</div>${check('keep','Remember my routine in this browser',skin.value.keep)}<div class="dy-actions">${submit('Save routine')}${p?btn('home','Cancel'):''}</div></form>${skinFooter()}`;
 const rows=p[s.period];return hero('skincare','SKINCARE / DAILY CARE','Your routine.','Your plan, not a record of what you used.')+`<nav class="dy-tabs" aria-label="Personal skincare routine">${btn('am','Morning',s.period==='am'?'primary':'','sun',s.period==='am')}${btn('pm','Evening',s.period==='pm'?'primary':'','moon',s.period==='pm')}</nav>`+box('YOUR STEPS',s.period==='am'?'Morning routine':'Evening routine',rows.length?list(rows):'<p>No steps planned for this time of day.</p>')+`${box('NEXT STEP','Keep it easy to repeat',`<p>${rows.length?'On a busy day, make time for the routine you already chose instead of trying new products just to fill out the list.':'Add a step only if you already use a product at this time of day. It’s fine to leave the list blank.'}</p>`)}<div class="dy-actions">${btn('edit','Edit routine','primary','settings')}</div>${skinFooter()}`;
}
function skinFooter(){return `<div class="dy-actions">${btn('sample','Open One Less Step sample','soft')}${btn('help','Reaction help')}${skin.value.plan?btn('reset','Clear routine'):''}</div>${localNotice(skin)}`;}
function sleepPlan(p){return `<form class="dy-box" data-dy-form="sleep-plan"><span class="dy-kicker">YOUR TARGET SCHEDULE</span><h3>${p?'Edit bedtime plan':'Set a bedtime plan'}</h3><p>Choose times that fit your life. Planned times aren’t recorded as sleep.</p><div class="dy-grid">${timeField('bed','Target bedtime',p?.bed)}${timeField('wake','Target wake time',p?.wake)}</div>${textLines('steps','Wind-down routine (optional)',p?.steps)}${check('keep','Remember my sleep plan and logs in this browser',sleep.value.keep)}<div class="dy-actions">${submit('Save bedtime plan')}${btn('home','Cancel')}</div></form>`;}
function sleepLog(day){const x=sleep.value.entries[day];return `<form class="dy-box" data-dy-form="sleep-log"><span class="dy-kicker">MANUAL LOG</span><h3>${x?'Edit sleep check-in':'Log a sleep check-in'}</h3><p>Enter the time you went to bed and got up. The total is time between those entries, not measured time asleep.</p><div class="dy-grid"><label class="dy-field">Wake date<input type="date" name="day" required max="${today()}" value="${day}" ${x?'readonly':''}></label><label class="dy-field">When did you go to bed?<select name="night" required><option value="" ${x?'':'selected'} disabled>Choose the day</option><option value="previous" ${x?.night==='previous'?'selected':''}>Day before waking</option><option value="same" ${x?.night==='same'?'selected':''}>Same day as waking</option></select></label>${timeField('bed','Went to bed at',x?.bed)}${timeField('wake','Got up at',x?.wake)}</div><label class="dy-field">How rested did you feel? (optional)<select name="rested"><option value="">Not recorded</option>${Object.entries(rested).map(([k,l])=>`<option value="${k}" ${x?.rested===k?'selected':''}>${l}</option>`).join('')}</select></label><p role="alert" class="dy-error"></p><div class="dy-actions">${submit('Save sleep check-in')}${btn('home','Cancel')}</div></form>`;}
function sleepView(s){
 const p=sleep.value.plan,day=s.day||today(),x=sleep.value.entries[day];
 const heading=hero('sleep','SLEEP / NIGHT STUDIO','Make room for rest.','Set your own bedtime and wind-down routine, then check in after you wake.');
 if(s.view==='plan')return heading+sleepPlan(p)+localNotice(sleep);
 if(s.view==='log')return heading+sleepLog(day)+localNotice(sleep);
 if(s.view==='settings')return heading+`<form class="dy-box" data-dy-form="sleep-settings"><span class="dy-kicker">LOCAL DATA</span><h3>Privacy & sharing</h3>${check('keep','Remember my sleep plan and logs in this browser',sleep.value.keep)}${check('fitness','Share manual time in bed with Fitness',sleep.value.fitness)}<p>Fitness receives only time in bed for the selected wake date. It does not receive your times, routine, or how you felt. Samsung Health is not connected.</p><div class="dy-actions">${submit('Save sleep settings')}${btn('home','Cancel')}${btn('reset','Erase Sleep data')}</div></form>${localNotice(sleep)}`;
 const days=week(day),recent=days.filter(d=>sleep.value.entries[d]);
 return heading+`<div class="dy-grid dy-sleep-cards">${box('YOUR SCHEDULE','Bedtime plan',p?`<div class="dy-times"><div><small>Bedtime</small><strong>${esc(p.bed)}</strong></div><div><small>Wake time</small><strong>${esc(p.wake)}</strong></div></div>${p.steps.length?list(p.steps):'<p>No wind-down steps added.</p>'}<div class="dy-actions">${btn('plan','Edit plan','soft')}</div>`:`<p>No target times yet.</p>${btn('plan','Set bedtime plan','primary')}`)}${box('AFTER YOU WAKE','Sleep check-in',`<label class="dy-field dy-date">Wake date<input type="date" data-dy-date max="${today()}" value="${day}" required></label>${x?`<strong class="dy-stat">${durationText(x.minutes)}</strong><p>Time in bed · manual · ${rested[x.rested]||'Restfulness not recorded'}</p><p>${esc(x.bed)}${x.night==='previous'?' (previous day)':''} → ${esc(x.wake)}${p?`<br>Plan: ${esc(p.bed)} → ${esc(p.wake)} (current targets)` : ''}</p>`:'<p>No check-in recorded for this date.</p>'}<div class="dy-actions">${btn('log',x?'Edit check-in':'Log sleep','primary')}${x?btn('delete-entry','Remove entry'):''}</div>` )}</div>${x||p?box('NEXT STEP','Compare what you planned with what happened',`<p>${x?(x.rested?'Log another comparable night and note how rested you felt. One check-in alone doesn’t show a trend.':'At your next check-in, add how rested you felt alongside the times. Time in bed isn’t measured sleep.'):'Try one wind-down step you can repeat, then record your actual bed and wake times in the next check-in.'}</p>`):''}${box('LAST 7 WAKE DATES','Time in bed',recent.length?`<ul class="dy-week" aria-label="Time in bed by wake date">${days.map(d=>{const row=sleep.value.entries[d];return `<li title="${dayName(d)}"><span>${dayName(d,{weekday:'short'})}</span><strong>${row?durationText(row.minutes):'—'}</strong></li>`;}).join('')}</ul><p>${recent.length} of 7 wake dates logged · missing dates are not zero.</p>`:'<p>No recent logs yet. Manual check-ins will show here.</p>')}<div class="dy-actions">${btn('settings','Privacy & sharing','soft','lock')}</div>${localNotice(sleep)}`;
}
function summary(bot,day){
 if(bot==='fitness'){const r=fitnessDailyStatus(day);return r===null?'No workout check-in':r?'Workout logged':'Rest day logged';}
 if(bot==='nutrition'){const r=nutritionDayForFitness(day);return r?`${Math.round(r.kcal)} kcal · ${Math.round(r.protein*10)/10} g protein logged`:'No meals logged';}
 if(bot==='sleep'){const r=sleep.value.entries[day];return r?`${durationText(r.minutes)} in bed · manual`:'No sleep check-in';}
 return skin.value.plan?`${skin.value.plan.am.length} AM · ${skin.value.plan.pm.length} PM steps planned`:'No personal routine set up';
}
export function skincareChatRoutine(period){return skin.value.plan?.[period]?.slice()??null;}
export function sleepChatCheckin(date){return sleep.value.entries[date]??null;}
export function latestSleepChatDate(){return Object.keys(sleep.value.entries).filter(day=>day<=today()).sort().at(-1)??null;}
export function sleepChatPlan(){return sleep.value.plan;}
export function saveSleepFromChat(d){
 if(sleepChatCheckin(d.date)!==d.existing)return false;
 const {bed,wake,night,minutes,rested}=d;sleep.value.entries[d.date]={bed,wake,night,minutes,rested};sleep.save();state.sleep.day=d.date;state.sleep.view='home';document.dispatchEvent(new Event('kai:sleep-chat-saved'));return true;
}
export function overallChatSummary(day=today()){return Object.entries(specialists).filter(([key])=>overall.value.share[key]).map(([key,[label]])=>({key,label,text:(key==='skincare'&&day!==today()?'Current plan only · ':'')+summary(key,day)}));}
function overallView(s){
 const day=today(),a=overall.value.answers[day];
 const heading=hero('overall',dayName(day),'Today’s check-in','Name your focus for today, then pick it up with a specialist.');
 if(s.view==='settings')return heading+`<form class="dy-box" data-dy-form="overall-settings"><span class="dy-kicker">LOCAL CONNECTIONS</span><h3>Choose what Overall can see</h3><p>Only summary values are shown here, not your body measurements, exercise details, meal items, product names or sleep times.</p>${Object.entries(specialists).map(([k,[l]])=>check(k,`Show ${l} summary in Overall`,overall.value.share[k])).join('')}${check('keep','Remember Overall check-ins and preferences in this browser',overall.value.keep)}<div class="dy-actions">${submit('Save Overall settings')}${btn('home','Cancel')}${btn('reset','Erase Overall data')}</div></form>${localNotice(overall)}`;
 return heading+(s.view==='edit'||!a?`<form class="dy-box dy-checkin" data-dy-form="overall"><span class="dy-kicker">DAILY CHECK-IN</span><h3>How is your day going?</h3><fieldset><legend>How’s your energy?</legend><div class="dy-choices">${Object.entries(feelings).map(([k,v])=>`<label><input type="radio" name="energy" value="${k}" ${a?.energy===k?'checked':''} required><span>${v}</span></label>`).join('')}</div></fieldset><label class="dy-field">What would you like to focus on?<select name="focus" required><option value="" disabled ${a?'':'selected'}>Choose one</option>${Object.entries(specialists).map(([b,[l]])=>`<option value="${b}" ${a?.focus===b?'selected':''}>${l}</option>`).join('')}<option value="none" ${a?.focus==='none'?'selected':''}>Nothing right now</option></select></label><div class="dy-actions">${submit('Save daily check-in')}${a?btn('home','Cancel'):''}</div></form>`:box('TODAY’S CHECK-IN','Your next step',`<p><strong>${feelings[a.energy]}</strong> · ${specialists[a.focus]?.[0]||'No focus chosen'}</p><p>${({fitness:'Log what you actually trained, or mark a rest day.',nutrition:'Start with a meal you actually ate and review its portions.',skincare:'Review your own morning or evening steps.',sleep:'Check your bedtime plan or log your night.',none:'No action needed. The specialist bots are here if you want them.'})[a.focus]}</p><div class="dy-actions">${specialists[a.focus]?link(a.focus,`Open ${specialists[a.focus][0]}`):''}${btn('edit','Edit check-in')}</div>`,'dy-checkin'))+`<div class="dy-overview"><div class="dy-row"><div><h3>Specialist summaries</h3></div>${btn('settings','Manage summaries','soft','settings')}</div><div class="dy-grid">${Object.entries(specialists).map(([k,[l,g]])=>`<button class="dy-bot-card" type="button" data-bot="${k}"><span>${icon(g,17)}</span><div><strong>${l}</strong><small>${overall.value.share[k]?summary(k,day):'Summary not shared'}</small></div>${icon('arrow',17)}</button>`).join('')}</div></div>${localNotice(overall)}`;
}
// Unsubmitted controls belong to this tab, not the persisted record. Key drafts by form and record date.
const pendingForms={sleep:new Map(),skincare:new Map(),overall:new Map()};
export function mountDaily(root,demo){
 if(!root)return;const bot=root.dataset.daily,s=state[bot],store={sleep,skincare:skin,overall}[bot];
 const pending=pendingForms[bot];
 const formKey=form=>form.dataset.dyForm==='sleep-log'?`sleep-log:${s.day||today()}`:form.dataset.dyForm;
 const show={sleep:sleepView,skincare,overall:overallView}[bot];
 function render(focus=false){
  const sample=bot==='skincare'&&s.view==='sample';if(demo)demo.hidden=!sample;
  root.innerHTML=sample?`<div class="dy-box dy-row"><strong>Fictional sample · not your personal routine</strong>${btn('home','Back to my routine','soft','back')}</div>`:show(s);
  const form=root.querySelector('form[data-dy-form]');const values=form&&pending.get(formKey(form));
  if(values)for(const field of form.elements){if(!field.name||!Object.hasOwn(values,field.name))continue;if(field.type==='radio')field.checked=values[field.name]===field.value;else if(field.type==='checkbox')field.checked=values[field.name];else field.value=values[field.name];}
  if(focus){root.closest('.thread-scroll,.messages')?.scrollTo(0,0);(root.querySelector('[data-dy-title]')||root.querySelector('button'))?.focus({preventScroll:true});}
 }
 document.addEventListener('kai:sleep-chat-saved',()=>{if(bot==='sleep'&&root.isConnected)render();},{signal:root.kaiSignal});
 root.addEventListener('input',e=>{const form=e.target.form;if(!form?.dataset.dyForm)return;const values=Object.fromEntries(new FormData(form));for(const field of form.elements)if(field.type==='checkbox'&&field.name)values[field.name]=field.checked;pending.set(formKey(form),values);});
 function persist(label){const ok=store.save();s.view='home';render(true);document.querySelector('#announcer').textContent=ok?label:'Updated in this tab. Browser storage was unavailable.';}
 root.addEventListener('click',e=>{const cmd=e.target.closest('[data-dy]')?.dataset.dy;if(!cmd)return;
  if(cmd==='reset'){if(!confirm(`Erase ${bot} data on this browser?`))return;store.reset();pending.clear();document.dispatchEvent(new CustomEvent('kai:local-records-erased',{detail:bot}));s.view='home';render(true);return;}
  if(cmd==='delete-entry'){if(!confirm('Remove this sleep check-in?'))return;delete sleep.value.entries[s.day||today()];persist('Sleep entry removed.');return;}
  if(cmd==='am'||cmd==='pm'){s.period=cmd;render();root.querySelector(`[data-dy=${cmd}]`).focus();return;}
  if(cmd==='home'){const form=root.querySelector('form[data-dy-form]');if(form)pending.delete(formKey(form));}
  s.view=cmd;render(true);
 });
 root.addEventListener('change',e=>{if(e.target.matches('[data-dy-date]')&&e.target.validity.valid){s.day=e.target.value;render();root.querySelector('[data-dy-date]')?.focus();}});
 root.addEventListener('submit',e=>{
  const form=e.target,k=form.dataset.dyForm;if(!k)return;e.preventDefault();const d=Object.fromEntries(new FormData(form));
  const key=formKey(form);
  if(k==='skin'){skin.value.plan={am:cleanLines(d.am),pm:cleanLines(d.pm)};skin.value.keep=!!d.keep;}
  if(k==='sleep-plan'){if(d.bed===d.wake){form.elements.wake.setCustomValidity('Choose a wake time different from bedtime.');form.elements.wake.reportValidity();form.elements.wake.oninput=()=>form.elements.wake.setCustomValidity('');return;}sleep.value.plan={bed:d.bed,wake:d.wake,steps:cleanLines(d.steps)};sleep.value.keep=!!d.keep;}
  if(k==='sleep-log'){
   const start=`${d.night==='previous'?offset(d.day,-1):d.day}T${d.bed}`,end=`${d.day}T${d.wake}`,minutes=elapsed(start,end);
   const err=form.querySelector('.dy-error');if(!Number.isFinite(minutes)||minutes<=0||minutes>24*60||new Date(end)>new Date()){err.textContent='Check the dates and times. Wake time must be in the past and after bedtime, within 24 hours.';return;}
   if(d.day!==(s.day||today())&&sleep.value.entries[d.day]&&!confirm('Replace the sleep check-in on that date?'))return;
   sleep.value.entries[d.day]={bed:d.bed,wake:d.wake,night:d.night,minutes,rested:d.rested};s.day=d.day;
  }
  if(k==='sleep-settings'){sleep.value.keep=!!d.keep;sleep.value.fitness=!!d.fitness;}
  if(k==='overall'){if(!Object.hasOwn(feelings,d.energy)||!(d.focus==='none'||Object.hasOwn(specialists,d.focus)))return;overall.value.answers[today()]={energy:d.energy,focus:d.focus};}
  if(k==='overall-settings'){overall.value.keep=!!d.keep;overall.value.share=Object.fromEntries(Object.keys(specialists).map(b=>[b,!!d[b]]));}
  if(['skin','sleep-plan','sleep-settings','overall-settings'].includes(k))store.saveSetup();
  pending.delete(key);persist('Updated.');
 });render();
}

export function dailyGroqFacts(preferred){
 const date=preferred??latestSleepChatDate();
 const sleepEntry=date?sleepChatCheckin(date):null;
 const weekEntries=Object.entries(sleep.value.entries).filter(([d,v])=>d>=offset(today(),-6)&&d<=today()&&Number.isFinite(v.minutes));
 const overallDate=preferred??Object.keys(overall.value.answers).filter(d=>d<=today()).sort().at(-1)??null;
 return {sleep:{plan:sleepChatPlan(),date,entry:sleepEntry,averageMinutes:weekEntries.length?Math.round(weekEntries.reduce((n,[,v])=>n+v.minutes,0)/weekEntries.length):null,sampleCount:weekEntries.length},
  skincare:{am:skincareChatRoutine('am'),pm:skincareChatRoutine('pm')},overall:{date:overallDate,checkin:overallDate?overall.value.answers[overallDate]:null}};
}
