import {icon} from './icons.js?v=2';

// All values are fictional. State intentionally lives only in this page's memory.
const lifts={
 squat:{name:'Goblet squat',pattern:'Lower body',gear:'One dumbbell',load:8,previous:'10 reps · 8 kg',setup:'Hold one dumbbell close to your chest. Move only as low as you can comfortably control.'},
 press:{name:'Dumbbell bench press',pattern:'Upper-body push',gear:'Dumbbells + bench',load:6,previous:'10 reps · 6 kg each',each:true,setup:'Start with a load you can set up and lower with control. Use a stable bench.'},
 push:{name:'Wall push-up',pattern:'Upper-body push',gear:'Clear wall · no bench',load:null,previous:'No comparable sample',setup:'Place your hands on a stable wall. Step back only as far as you can maintain a steady body line.'},
 row:{name:'One-arm dumbbell row',pattern:'Accessory pull',gear:'One dumbbell + stable support',load:6,previous:'10 reps per side · 6 kg',side:true,setup:'Use a stable support. Pull with control instead of turning your torso to finish the rep.'},
};
const base=()=>({ready:false,days:'mon',draftDays:'mon',view:'today',edits:{short:false,swap:false},draft:null,logs:[],restUntil:0,cue:false,editing:false,finished:false});
let s=base(), root=null, tick=0, lastLog=0;
const asset='./assets/bots/fitness';
const list=(edits=s.edits)=>['squat',edits.swap?'push':'press',...(!edits.short?['row']:[])];
const tasks=()=>list().flatMap(id=>[{id,n:1},{id,n:2}]);
const total=()=>s.edits.short?15:25;
const days=()=>s.days==='mon'?['Mon','Thu']:['Tue','Fri'];
const shortName=(id)=>lifts[id].name;
const ico=(name,size=16)=>icon(name,size);
const btn=(action,text,kind='soft',glyph='',attrs='')=>`<button type="button" class="fit-btn ${kind}" data-fit="${action}" ${attrs}>${glyph?ico(glyph):''}<span>${text}</span></button>`;
const face=(phase='focus',kind='')=>`<div class="fit-mascot ${kind}" aria-hidden="true"><img src="${asset}-${phase}.webp" alt="" width="180" height="180"></div>`;
const back=(action)=>btn(action,'Back to Today','quiet','back');
const label=(text)=>`<p class="fit-label">${text}</p>`;
const heading=(title,desc,step='')=>`<header class="fit-heading">${step?label(step):''}<h2 data-fit-title tabindex="-1">${title}</h2>${desc?`<p>${desc}</p>`:''}</header>`;
const lock=()=>`<p class="fit-disclaimer">${ico('lock',13)} Fictional workout · No account, chat, or health data</p>`;
function intro(){return `<div class="fit-intro"><span class="fit-brandmark">${ico('dumbbell',16)}</span><div>${label('KAI FITNESS / WORKOUT STUDIO')}<p>THE INTERRUPTED WORKOUT</p></div><span class="fit-preview"><i></i> Interactive demo</span></div>`;}
function weekMini(){const letters=['M','T','W','T','F','S','S'];const which=s.days==='mon'?[0,3]:[1,4];return `<div class="fit-week-mini" aria-hidden="true">${letters.map((x,i)=>`<span class="${i===which[0]?'is-current':i===which[1]?'is-planned':''}">${x}</span>`).join('')}</div>`;}
function hero(){return `<article class="fit-hero"><div class="fit-hero-copy">${label(`${s.finished?'SESSION RECAP':'TODAY’S SESSION'} <i></i> FULL BODY A`)}<h2 data-fit-title tabindex="-1">${s.finished?'Nice work.':'Ready to move?'}</h2><p>${s.finished?'Your sample sets are ready to review.':'A simple strength session. Change what you need without rewriting the week.'}</p><div class="fit-hero-tags"><span>${ico('clock',13)} ${total()} min</span><span>${ico('dumbbell',14)} ${list().length} movements</span>${s.edits.short||s.edits.swap?'<span>Today only</span>':''}</div></div><div class="fit-hero-art" aria-hidden="true"><div class="fit-orbit orbit-a"></div><div class="fit-orbit orbit-b"></div><div class="fit-orbit orbit-c"></div><i class="fit-art-cross c1">+</i><i class="fit-art-cross c2">+</i><img src="${asset}.webp" width="180" height="180" alt=""><span>02 / FITNESS</span></div></article>`;}
function movements(){return `<div class="fit-movements" aria-label="Today’s movements">${list().map((id,i)=>`<div class="fit-movement"><span class="fit-no">0${i+1}</span><div><strong>${lifts[id].name}</strong><small>${lifts[id].pattern} · ${lifts[id].gear}</small></div><span class="fit-set-tag">2 × 8–12</span></div>`).join('')}</div>`;}
function today(){return `${hero()}<div class="fit-action-bar">${btn(s.finished?'recap':'start',s.finished?'View demo recap':s.logs.length?'Resume workout':'Start workout','primary',s.finished?'check':'arrow')}${btn('week','See week','soft','calendar')}${!s.ready?btn('setup','Demo setup','quiet','settings'):'<span class="fit-configured">'+ico('check',13)+' Sample plan ready</span>'}</div>
${!s.finished?`<div class="fit-interrupt"><div class="fit-interrupt-copy">${label('THE SCENARIO')}<h3>Plans change.</h3><p>Try having 15 minutes and no free bench.</p></div><div class="fit-choices">${btn('short',s.edits.short?'15 min applied':'Shorten to 15 min','chip','clock',s.logs.length||s.edits.short?'disabled':'')}${btn('swap',s.edits.swap?'Swap applied':'Bench is taken','chip','repeat',s.logs.length||s.edits.swap?'disabled':'')}${!s.edits.short&&!s.edits.swap&&!s.logs.length?btn('both','Try both together','link','arrow'):''}</div>${s.edits.short||s.edits.swap?`<p class="fit-note">Today only · Your weekly plan stays the same. ${!s.logs.length?'<button type="button" data-fit="original">Restore original</button>':''}</p>`:''}</div>`:''}
<section class="fit-session-summary" aria-label="Workout outline"><div class="fit-section-head">${label('WORKOUT OUTLINE')}<span>Easy warm-up first</span></div>${movements()}</section>${lock()}`;}
function setup(){return `${back('today')}${heading('Set up the sample week','The goal and gear are preset for this demo. Pick the days you want to preview.','01 / QUICK FIT')}<div class="fit-pane"><dl class="fit-setup-grid"><div><dt>Goal</dt><dd>Build strength</dd></div><div><dt>Experience</dt><dd>Getting started</dd></div><div><dt>Session length</dt><dd>25 minutes</dd></div><div><dt>Equipment</dt><dd>Dumbbells + bench</dd></div></dl><fieldset class="fit-fieldset"><legend>Which two days fit?</legend><div class="fit-choices">${btn('days-mon','Mon + Thu','chip','calendar',`aria-pressed="${s.draftDays==='mon'}"`)}${btn('days-tue','Tue + Fri','chip','calendar',`aria-pressed="${s.draftDays==='tue'}"`)}</div></fieldset></div><div class="fit-action-bar">${btn('save-setup','Use this demo plan','primary','check')}${btn('today','Cancel','quiet')}</div>${lock()}`;}
function week(){return `${back('today')}${heading('Two sessions, one steady week.','The weekly plan stays intact even if you shorten or swap a movement today.','YOUR SAMPLE WEEK')}<div class="fit-pane">${weekMini()}<div class="fit-week-list"><div><span>${days()[0]} / TODAY</span><strong>Full Body A</strong><small>25 min planned${s.edits.short||s.edits.swap?` · ${total()} min today${s.edits.swap?' with a no-bench swap':''}`:''}</small></div><div><span>${days()[1]} / UPCOMING</span><strong>Full Body B</strong><small>25 min planned · Unchanged</small></div></div></div><div class="fit-action-bar">${btn('setup','Edit sample days','soft','settings')}${btn('today','Return to Today','quiet')}</div>${lock()}`;}
function line(type,title,text){return `<li class="diff-${type}"><span class="fit-diff-tag">${type==='keep'?'Keep':type==='swap'?'Replace':'Defer'}</span><div><strong>${title}</strong><p>${text}</p></div></li>`;}
function diff(){const d=s.draft;const onlyShort=d.short&&!s.edits.short, onlySwap=d.swap&&!s.edits.swap;return `${back('cancel')}${heading(onlyShort&&onlySwap?'15 minutes, no bench.':onlyShort?'Fold the workout to 15.':'Keep the push, skip the bench.','Review the changes before applying them.','TODAY ONLY / DRAFT')}<article class="fit-pane fit-diff-pane"><div class="fit-diff-head"><div><strong>${total()} <small>min now</small></strong>${ico('arrow',23)}<strong>${d.short?15:25} <small>min proposed</small></strong></div>${face(onlyShort?'focus':'wink',onlyShort?'fit-fold':'')}</div><ul class="fit-diff">${line('keep','Easy warm-up and goblet squats','Keep the first priority and your planned rest.')}${onlySwap?line('swap','Bench press → wall push-up','Same general pressing goal. Uses a clear wall, and no dumbbell load carries over.'):line('keep',shortName(d.swap?'push':'press'),'Keep the current pressing movement.')}${onlyShort?line('defer','One-arm dumbbell row','Save this accessory for another day instead of rushing the main work.') : !d.short?line('keep','One-arm dumbbell row','The available time is unchanged, so the accessory stays.'):''}</ul></article><div class="fit-action-bar">${btn('apply','Apply today only','primary','check')}${btn('cancel','Keep current session','quiet')}</div><p class="fit-scope">Your next workout and saved weekly plan won’t change.</p>`;}
function previous(id){const item=s.logs.findLast(x=>x.id===id);const lift=lifts[id];return item?`${item.reps} reps${lift.side?' per side':''}${item.load===null?'':` · ${item.load} kg${lift.each?' each':''}`} (this session)`:lift.previous;}
function resting(){return Math.max(0,Math.ceil((s.restUntil-Date.now())/1000));}
function seconds(n){return `${Math.floor(n/60)}:${String(n%60).padStart(2,'0')}`;}
function focus(){const all=tasks(),item=all[s.logs.length], id=item?.id, lift=lifts[id];const row=lift?s.logs.findLast(x=>x.id===id):null;const reps=row?.reps??10, load=row?.load??lift?.load;const rest=resting();return `<header class="fit-focus-top">${back('today')}<span class="fit-preview"><i></i> Focus mode · Demo</span></header><section class="fit-focus"><div class="fit-focus-progress"><span>${s.logs.length} of ${all.length} sets logged</span><progress value="${s.logs.length}" max="${all.length}" aria-label="Demo sets logged"></progress></div>
${item?`${heading(lift.name,`${lift.pattern} · Set ${item.n} of 2`,null)}<div class="fit-focus-meta"><span>${ico('dumbbell',14)} ${lift.gear}</span>${btn('cue',s.cue?'Hide setup cue':'How to set up','quiet','info',`aria-expanded="${s.cue}"`)}</div><p class="fit-cue" ${s.cue?'':'hidden'}>${lift.setup}</p>${!s.logs.length?'<p class="fit-warmup">Before the first set: take a few minutes to warm up and try a few easy practice reps.</p>':''}<div class="fit-data"><div><span>PREVIOUS</span><strong>${previous(id)}</strong></div><div><span>ACTUAL SET</span><strong data-fit-actual>${reps} reps${lift.side?' per side':''}${load===null?'':` · ${load} kg${lift.each?' each':''}`}</strong></div></div>
${s.editing?`<form class="fit-edit" data-fit-form><label>Reps${lift.side?' per side':''}<input name="reps" type="number" required min="1" max="99" step="1" value="${reps}" inputmode="numeric"></label>${load===null?'':`<label>Weight (${lift.each?'kg each':'kg'})<input name="load" type="number" required min="0" max="250" step="any" value="${load}" inputmode="decimal"></label>`}<button class="fit-btn primary" type="submit">${ico('check')}<span>Log edited set</span></button>${btn('edit','Cancel','quiet')}</form>`:`<div class="fit-action-bar fit-focus-actions">${btn('log','Log set','primary','check')}${btn('edit','Edit actual','soft','settings')}</div>`}`:`${heading('All sample sets logged.','Finish to see your demo recap.','SESSION DONE')}`}
<div class="fit-rest" ${rest?'':'hidden'} data-fit-rest><div><span>REST TIMER</span><strong data-fit-timer aria-live="off">${seconds(rest)}</strong></div><div class="fit-choices">${btn('extend','+15 sec','chip')}${btn('skip','Skip rest','quiet')}</div></div><div class="fit-focus-foot">${s.logs.length?btn('undo','Undo last set','quiet','back'):''}${btn('finish','Finish demo',s.logs.length&&!item?'primary':'quiet','check',s.logs.length?'':'disabled')}</div><p class="fit-disclaimer">${ico('lock',13)} Sample numbers only. Nothing is saved after reload.</p></section>`;}
function recap(){const changed=s.edits.short||s.edits.swap;const example=s.logs.find(x=>x.id==='squat');return `${back('today')}${heading('A session that fit.','You finished the interactive workout demo. These sample sets aren’t part of a real training log.','DEMO RECAP')}<div class="fit-recap-card fit-pane"><div><span class="fit-preview"><i></i> DEMO COMPLETE</span><strong>${s.logs.length} <small>${s.logs.length===1?'set':'sets'} logged</small></strong><p>${changed?'Today’s changes stayed with this session.':'The original sample session stayed intact.'} Your next session is still planned for ${days()[1]}.</p></div>${face('delight','fit-nod')}</div><div class="fit-receipt">${label('PROGRESS RECEIPT')}<h3>${example?'Repeat before increasing.':'No load change suggested.'}</h3><p>${example?`You logged a ${example.reps}-rep goblet squat set at ${example.load} kg. One demo session isn’t enough to recommend more weight.`:'Keep this sample plan as-is until there is comparable training history.'}</p></div><div class="fit-action-bar">${btn('week','See unchanged week','soft','calendar')}${btn('restart','Restart demo','quiet','repeat')}</div>`;}
function mark(msg){const live=document.querySelector('#announcer');if(live){live.textContent='';requestAnimationFrame(()=>live.textContent=msg);}}
function draw({focusHeading=false,focusAction=null,focusInput=false}={}){
 if(!root?.isConnected)return;
 const mode=s.view;
 root.closest('.thread')?.classList.toggle('fitness-focus-mode',mode==='focus');
 root.dataset.view=mode;
 root.innerHTML=`${mode==='focus'?'':intro()}<div class="fit-content">${({today,setup,week,diff,focus,recap})[mode]()}</div>`;
 if(focusHeading){root.closest('.thread-scroll')?.scrollTo(0,0);root.querySelector('[data-fit-title]')?.focus({preventScroll:true});}
 else if(focusInput){root.querySelector('.fit-edit input')?.focus();}
 else if(focusAction){root.querySelector(`[data-fit="${focusAction}"]:not(:disabled)`)?.focus({preventScroll:true});}
}
function propose(kind){if(s.logs.length||s.finished)return;const d={...s.edits};if(kind!=='swap')d.short=true;if(kind!=='short')d.swap=true;s.draft=d;s.view='diff';draw({focusHeading:true});}
function log(data){if(Date.now()-lastLog<380)return;const item=tasks()[s.logs.length];if(!item)return;const lift=lifts[item.id];const prev=s.logs.findLast(x=>x.id===item.id);const reps=data?Number(data.get('reps')):prev?.reps??10;const load=lift.load===null?null:data?Number(data.get('load')):prev?.load??lift.load;
 if(!Number.isInteger(reps)||reps<1||reps>99||load!==null&&(!Number.isFinite(load)||load<0||load>250))return;
 lastLog=Date.now();s.logs.push({...item,reps,load});s.editing=s.cue=false;s.restUntil=s.logs.length<tasks().length?Date.now()+90000:0;draw({focusAction:s.logs.length===tasks().length?'finish':'log'});mark(`${lift.name}, set ${item.n} recorded in the demo.${s.restUntil?' Rest timer started.':''}`);
}
function handle(e){
 const b=e.target.closest('button[data-fit]');if(!b||b.disabled)return;const a=b.dataset.fit;
 if(['short','swap','both'].includes(a)){propose(a);return;}
 if(a==='log'){if(e.detail<2)log();return;}
 if(a==='cue'){s.cue=!s.cue;b.setAttribute('aria-expanded',String(s.cue));b.querySelector('span').textContent=s.cue?'Hide setup cue':'How to set up';root.querySelector('.fit-cue').hidden=!s.cue;return;}
 if(a==='edit'){s.editing=!s.editing;draw(s.editing?{focusInput:true}:{focusAction:'edit'});return;}
 if(a==='extend'||a==='skip'){if(a==='extend'&&resting()){s.restUntil+=15000;root.querySelector('[data-fit-timer]').textContent=seconds(resting());mark('15 seconds added to rest.');}else{s.restUntil=0;root.querySelector('[data-fit-rest]').hidden=true;(root.querySelector('[data-fit=log], .fit-edit input, [data-fit=finish]'))?.focus({preventScroll:true});mark('Rest timer skipped.');}return;}
 if(a==='undo'){if(!s.logs.length)return;s.logs.pop();lastLog=0;s.restUntil=0;s.editing=s.cue=false;draw({focusAction:'log'});mark('Last demo set removed.');return;}
 if(a==='days-mon'||a==='days-tue'){s.draftDays=a.slice(5);draw({focusAction:a});return;}
 switch(a){case 'apply':s.edits=s.draft;s.draft=null;s.view='today';mark('Changes applied to today only.');break;
 case 'original':s.edits={short:false,swap:false};s.view='today';mark('Original session restored.');break;
 case 'cancel':s.draft=null;s.view='today';break;
 case 'save-setup':s.days=s.draftDays;s.ready=true;s.view='today';mark('Demo plan ready.');break;
 case 'start':s.view='focus';break;
 case 'finish':if(!s.logs.length)return;s.finished=true;s.restUntil=0;s.editing=s.cue=false;s.view='recap';break;
 case 'restart':s=base();lastLog=0;break;
 case 'today':s.editing=false;s.view='today';break;
 case 'setup':s.draftDays=s.days;s.view=a;break;
 case 'recap':case 'week':s.view=a;break;
 default:return;}
 draw({focusHeading:true});
}
export function mountFitness(element){
 root=element;
 clearInterval(tick);
 if(!root)return;
 root.addEventListener('click',handle);
 root.addEventListener('submit',e=>{if(!e.target.matches('[data-fit-form]'))return;e.preventDefault();log(new FormData(e.target));});
 draw();
 tick=setInterval(()=>{const node=root?.querySelector('[data-fit-timer]');if(!node||!s.restUntil)return;const n=resting();node.textContent=seconds(n);if(!n){const panel=node.closest('[data-fit-rest]');const hadFocus=panel.contains(document.activeElement);panel.hidden=true;s.restUntil=0;if(hadFocus)root.querySelector('[data-fit=log], .fit-edit input, [data-fit=finish]')?.focus({preventScroll:true});mark('Rest timer finished.');}},250);
}
