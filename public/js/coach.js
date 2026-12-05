import {localRecords,readSetup,writeSetup,remembersSetup} from './account-storage.js?v=4';
import {offset,dayName} from './daily-data.js?v=5';
import {icon} from './icons.js?v=2';
import {foods,phase,activity,program,targets} from './coach-data.js?v=6';
const storekey='kai-coach-local-v1';
const fresh=()=>({fit:null,nut:null,shared:false,meals:[],workouts:[],remember:false});
const setup=readSetup('nutrition');
let db={...fresh(),nut:setup?.profile??null};try{const raw=localRecords.getItem(storekey);if(raw){const d=JSON.parse(raw);if(d.remember&&Array.isArray(d.meals)&&Array.isArray(d.workouts))db={...db,...d};}}catch{}
const ui={fitness:{step:0,draft:null,tab:'today'},nutrition:{step:0,draft:null,tab:'today',plate:[],photo:null,text:'',issue:''}};
const date=()=>{const n=new Date();return `${n.getFullYear()}-${String(n.getMonth()+1).padStart(2,'0')}-${String(n.getDate()).padStart(2,'0')}`;};
const logDay=()=>ui.nutrition.day||date();
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=x=>new Intl.NumberFormat('en-IN',{maximumFractionDigits:1}).format(x);
const id=()=>globalThis.crypto.randomUUID?.()||`${Date.now()}-${Math.random()}`;
const phaseOptions=Object.entries(phase);
const foot=()=>`<p class="cc-privacy">${icon('lock',13)} ${db.remember?'Saved only in this browser. No cloud sync.':remembersSetup?'Setup stays in this browser. Meal records are tab-only unless you turn on browser storage.':'This tab only unless you choose browser storage.'}</p>`;
const button=(act,text,style='soft',ico='')=>`<button type="button" class="cc-btn ${style}" data-cc="${act}">${ico?icon(ico,15):''}${text}</button>`;
const selected=(v,d,k)=>String(d[k]??'')===String(v)?'selected':'';
const opt=(k,label,arr,d,help='')=>`<label class="cc-field"><span>${label}</span><select required name="${k}"><option value="" disabled ${d[k]?'':'selected'}>Choose one</option>${arr.map(([v,t])=>`<option value="${v}" ${selected(v,d,k)}>${t}</option>`).join('')}</select>${help?`<small>${help}</small>`:''}</label>`;
const number=(k,label,d,min,max,step=1,req=false)=>`<label class="cc-field"><span>${label}</span><input type="number" name="${k}" ${req?'required':''} inputmode="decimal" min="${min}" max="${max}" step="${step}" value="${esc(d[k])}"></label>`;
const phaseCards=(d)=>`<fieldset class="cc-phase-picker"><legend>Training phase</legend>${phaseOptions.map(([k,name],i)=>`<label class="cc-phase-choice"><input type="radio" name="phase" value="${k}" ${d.phase===k?'checked':''} required><span><strong>${name}</strong><small>${['Lose body fat','Stay around your current weight','Build mass gradually','Train without a body-weight goal'][i]}</small></span></label>`).join('')}</fieldset>`;
const check=(k,text,d)=>`<label class="cc-check"><input type="checkbox" name="${k}" ${d[k]?'checked':''}> <span>${text}</span></label>`;
let dashboardPhase;
const phaseUsed=()=>dashboardPhase!==undefined?dashboardPhase:db.shared&&db.fit?.phase?db.fit.phase:null;
function start(bot,editing=false){const s=ui[bot];s.step=0;s.draft=editing?{...(bot==='fitness'?db.fit:db.nut)}:{};if(bot==='nutrition'&&!s.draft.phase&&phaseUsed()){s.draft.phase=phaseUsed();s.draft.follow=true;}}
const fitSteps=[
 ['Your goal','What are we working toward?','Pick the training phase and tell KAI how much lifting you’ve done.',d=>phaseCards(d)+opt('level','Lifting experience',[['new','New or returning'],['regular','I lift consistently']],d)],
 ['Your baseline','Start where you are.','Body measurements are optional here. They never set your starting weights.',d=>number('height','Height · cm (optional)',d,100,240,.1)+number('weight','Weight · kg (optional)',d,30,350,.1)+check('guard','I need a plan adapted for pain, injury, or a medical restriction.',d)],
 ['Your week','Make room for training.','Choose a setup and a weekly rhythm you can realistically repeat.',d=>opt('gear','Where you train',[['gym','Full gym'],['db','Home · dumbbells'],['body','Home · no equipment']],d)+opt('days','Training days per week',[[2,'2 days'],[3,'3 days'],[4,'4 days']],d)+opt('time','Time per session',[[20,'20 minutes'],[35,'35 minutes'],[50,'50 minutes']],d)],
 ['Connect','One goal, both coaches.','Choose what Nutrition can use. Logging and target setup still happen in Nutrition.',d=>`<div class="cc-recap"><strong>${phase[d.phase]||'Training phase'}</strong><p>${d.days||'—'} sessions / week · ${d.time||'—'} min each</p></div>${check('share','Share my training phase with Nutrition in this workspace. Height and weight are not shared.',d)}${check('remember','Remember my plans and logs in this browser (optional; avoid on shared devices).',{remember:db.remember})}`]
];
const nutSteps=[
 ['Your goal','What’s your nutrition goal?','Start with a goal or just track. No meal recommendations before you’ve logged anything.',d=>`${phaseUsed()?`<div class="cc-recap"><strong>From Fitness · ${phase[phaseUsed()]}</strong><p>Use it here or choose your own phase.</p></div>${check('follow','Use the phase from Fitness. Ask me to review targets if it changes.',d)}`:''}${opt('phase','Nutrition phase',phaseOptions,d)}${opt('mode','What would you like?', [['estimate','Estimate a starting energy and protein target'],['track','Track food without targets']],d)}`],
 ['Your baseline','Give the estimate context.','These details are only for the starting estimate. You can always use the logger without a target.',d=>d.mode==='track'?'<div class="cc-recap"><strong>Tracking only</strong><p>No body measurements or calorie targets needed.</p></div>':number('age','Age · years (19–78)',d,19,78,1,true)+number('height','Height · cm',d,100,240,.1,true)+number('weight','Weight · kg',d,30,350,.1,true)+opt('coeff','Which equation coefficient should KAI use?',[['f','Female reference'],['m','Male reference'],['skip','Neither · don’t estimate']],d,'Used by the equation only. Not a gender question or diagnosis.')+check('guard','I’m pregnant or nursing, under 19, have a history of disordered eating, or need a medically managed diet.',d)],
 ['Your activity','How active is a typical week?','Training and everyday movement both matter. Don’t count a workout twice.',d=>d.mode==='track'?'<div class="cc-recap"><strong>No activity estimate needed</strong><p>You can start logging immediately after review.</p></div>':opt('activity','Usual activity level',Object.entries(activity).map(([k,[,n]])=>[k,n]),d)+opt('training','Type of training',[['strength','Resistance training (or mixed)'],['endurance','Mostly endurance'],['general','No structured training']],d)],
 ['Review','Ready to start logging?','Your first calorie figure is an estimate, not a measured maintenance level. Incomplete logs never change your targets.'+(remembersSetup?' Your setup stays in this browser; saving meals is a separate choice.':''),d=>`<div class="cc-recap"><strong>${phase[d.follow&&phaseUsed()?phaseUsed():d.phase]||'Your phase'}</strong><p>${d.mode==='track'?'Track-only mode · no targets':d.guard||d.coeff==='skip'?'Tracking only · no estimate from this setup':'Estimate unlocked only for an eligible profile'}</p></div>${check('remember','Remember my plans and logs in this browser (optional; avoid on shared devices).',{remember:db.remember})}`]
];
function wizard(bot){const s=ui[bot],d=s.draft,steps=bot==='fitness'?fitSteps:nutSteps,[tag,title,copy,fields]=steps[s.step];return `<div class="cc-head"><span>KAI / ${bot.toUpperCase()}</span><small>STEP ${s.step+1} OF ${steps.length}</small></div><div class="cc-rail" aria-hidden="true">${steps.map(([l],i)=>`<span class="${i<=s.step?'on':''}"><i></i>${l}</span>`).join('')}</div><header class="cc-hero"><div><small>${tag.toUpperCase()}</small><h2 data-cc-title tabindex="-1">${title}</h2><p>${copy}</p></div><img src="./assets/bots/${bot}.webp" alt="" width="115" height="115"></header><form data-cc-form="wizard" autocomplete="off"><div class="cc-fields">${fields(d)}</div><div class="cc-actions">${s.step?button('back','Back','quiet','back'):''}<button class="cc-btn primary" type="submit">${s.step===3?(bot==='fitness'?'Build my training week':'Open my food log'):'Continue'} ${icon('arrow',15)}</button>${s.step===0&&!((bot==='fitness'?db.fit:db.nut))?button('sample','Skip to sample demo','quiet'):''}${(bot==='fitness'?db.fit:db.nut)?button('cancel','Cancel','quiet'):''}</div></form>${foot()}`;}
const dateDays={2:['Mon','Thu'],3:['Mon','Wed','Fri'],4:['Mon','Tue','Thu','Sat']};
function exerciseList(a,index){return program[a.gear][index%2].slice(0,a.time===20?3:4);}
function days(a){return dateDays[a.days]||dateDays[2];}
function dashboard(bot,title,sub){return `<header class="cc-dashboard"><div><small>KAI / ${bot.toUpperCase()}</small><h2 data-cc-title tabindex="-1">${title}</h2><p>${sub}</p></div><img src="./assets/bots/${bot}.webp" alt="" width="90" height="90"></header>`;}
function tabs(bot){const s=ui[bot];return `<nav class="cc-tabs" aria-label="${bot} views">${(bot==='fitness'?[['today','Training week'],['history','Workout log']]:[['today','Food log'],['targets','Targets']]).map(([k,l])=>`<button type="button" data-cc="tab-${k}" ${s.tab===k?'aria-current="page"':''}>${l}</button>`).join('')}${button('edit','Edit setup','quiet','settings')}</nav>`;}
function fit(){const a=db.fit,s=ui.fitness;const note=db.shared?'Shared with Nutrition':'Not shared with Nutrition';const sets=a.level==='regular'&&a.time!==20?3:2;
 if(s.tab==='history'){const w=db.workouts.slice().reverse();return `${dashboard('fitness','Workout log.',`<strong>${w.length}</strong> workouts logged · ${note}`)}${tabs('fitness')}${w.length?w.map(x=>`<article class="cc-panel"><strong>${esc(x.name)} · ${esc(x.date)}</strong><ul class="cc-list">${x.items.map(i=>`<li>${esc(i.exercise)} · ${i.sets} × ${i.reps}${i.load>0?` · ${i.load} kg`:''}</li>`).join('')}</ul></article>`).join(''):'<div class="cc-empty">Log your first session from Training week.</div>'}`;}
 if(s.tab==='workout'&&!a.guard){const i=s.workout, names=exerciseList(a,i);return `${dashboard('fitness',`Session ${i%2?'B':'A'}.`,'Record what you actually did. Leave an exercise blank if you skipped it.')}${tabs('fitness')}<form data-cc-form="workout"><div class="cc-panel"><strong>Easy warm-up first</strong><p>Keep the first sets comfortable. Use a load you can control; KAI hasn’t selected a weight.</p></div>${names.map((n,k)=>`<div class="cc-panel"><strong>${n}</strong><p>Plan: ${sets} sets of 8–12 · rest as needed</p><div class="cc-fields compact">${number('sets'+k,'Sets done',{},1,20)}${number('reps'+k,'Reps per set',{},1,100)}${number('load'+k,'Load · kg',{},0,500,.5)}</div></div>`).join('')}<p role="alert" class="cc-error">${esc(s.issue)}</p><div class="cc-actions"><button class="cc-btn primary" type="submit">Log workout</button>${button('tab-today','Cancel','quiet')}</div></form>`;}
 return `${dashboard('fitness','Your training week.',`${phase[a.phase]} · ${a.days} days / week · ${a.time} min per session`)}${tabs('fitness')}${a.guard?'<div class="cc-panel"><strong>This setup needs a human check.</strong><p>The preview can’t adapt a program for pain, injury or medical restrictions. Ask an appropriate clinician or physiotherapist before using a workout plan.</p></div>':`<div class="cc-training">${days(a).map((day,i)=>`<article class="cc-panel"><span class="cc-tag">${day.toUpperCase()} / SESSION ${i%2?'B':'A'}</span><h3>Full body ${i%2?'B':'A'}</h3><ul class="cc-list">${exerciseList(a,i).map(n=>`<li>${n} <small>${sets} × 8–12</small></li>`).join('')}</ul>${button('workout-'+i,'Open session','soft','arrow')}</article>`).join('')}</div>`}<div class="cc-panel cc-bridge"><div><strong>${note}</strong><p>${db.shared?'Nutrition can use this phase if you opt in there.':'Share your phase from Edit setup → Connect.'}</p></div><a class="cc-btn soft" href="#nutrition">Open Nutrition ${icon('arrow',15)}</a></div>`;
}
const totals=(xs)=>xs.reduce((r,x)=>r.map((v,i)=>v+x.values[i]*(x.grams/x.base)),[0,0,0,0]);
const nutrientNames=['Calories','Protein','Carbs','Fat'];
const valuesHtml=x=>`<div class="cc-numbers">${x.map((n,i)=>`<div><small>${nutrientNames[i]}</small><strong>${fmt(i===0?Math.round(n):n)}<span> ${i===0?'kcal':'g'}</span></strong></div>`).join('')}</div>`;
function nutTargets(){const a=db.nut,p=a.follow?phaseUsed():null;if(a.follow&&a.phase!==p)return {stale:true,p};return {t:targets(a)};}
function targetsView(){const a=db.nut,{t,stale,p}=nutTargets();return `${dashboard('nutrition','Your targets.',`${phase[a.phase]??'Tracking only'}${a.follow?' · from Fitness':''}`)}${tabs('nutrition')}${stale?`<div class="cc-panel"><strong>${p?`Fitness switched to ${phase[p]}.`:'Fitness stopped sharing.'}</strong><p>Review and confirm your Nutrition phase before KAI shows targets again.</p>${button('edit','Review phase','primary')}</div>`:t?`<div class="cc-panel"><span class="cc-tag">STARTING ESTIMATE · NOT MEASURED</span><div class="cc-targets"><div><span>Energy / day</span><strong>${fmt(t.kcal)} kcal</strong></div><div><span>Protein / day</span><strong>${fmt(t.protein)} g</strong></div></div><p>Estimated maintenance: ${fmt(t.maintenance)} kcal/day. ${a.phase==='cut'?'Cut uses a 10% reduction.':a.phase==='gain'?'Gain uses a 5% increase.':'No planned energy adjustment.'} The estimate can be off; it won’t update from incomplete logs. Carb and fat are tracked but don’t have prescribed targets.</p><details><summary>How this was calculated</summary><p><a href="https://pubmed.ncbi.nlm.nih.gov/2305711/" target="_blank" rel="noopener noreferrer">Mifflin–St Jeor resting energy estimate</a> × a rough activity factor (${activity[a.activity][0]}). Protein uses ${a.training==='strength'?'1.6':a.training==='endurance'?'1.4':'1.2'} g/kg as a starting heuristic${a.training!=='general'?' based on the <a href="https://pubmed.ncbi.nlm.nih.gov/28642676/" target="_blank" rel="noopener noreferrer">ISSN exercise guidance</a>':''}. Not intended for medical diets or individual clinical advice.</p></details></div>`:`<div class="cc-panel"><strong>No automatic target.</strong><p>${a.mode==='track'?'You chose tracking without targets.':'This preview doesn’t give an estimate for this setup. You can use the food log without a target or seek individualized guidance.'}</p></div>`}`;}
function photoDrop(s){return `<div class="cc-photo"><label><span>${icon('plus',17)} ${s.photo?'Replace photo':'Attach a meal photo'}</span><input name="photo" type="file" accept="image/png,image/jpeg,image/webp" aria-label="Attach a meal photo"></label>${s.photo?`<img class="cc-photo-preview" src="${esc(s.photo)}" alt="Your meal reference"><span>${button('remove-photo','Remove photo','quiet')}</span>`:''}<p>Private visual reference only. KAI can’t identify foods or weigh portions from the image in this preview.</p></div>`;}
function plate(s){const list=s.plate;return `<div class="cc-panel"><span class="cc-tag">REVIEW BEFORE LOGGING</span><h3>Your plate</h3>${list.length?`<ul class="cc-foods">${list.map((x,i)=>`<li><div><strong>${esc(x.name)}</strong><small>${x.grams} ${x.unit==='serving'?'serving(s)':'g'} · ${x.fdc?`<a href="https://fdc.nal.usda.gov/food-details/${x.fdc}/nutrients" target="_blank" rel="noopener noreferrer">USDA ${x.fdc}</a>`:'Your label entry'}</small></div>${button('edit-food-'+i,'Edit','quiet')}${button('remove-food-'+i,'Remove','quiet')}</li>`).join('')}</ul>${valuesHtml(totals(list))}<div class="cc-actions">${button('log-meal','Confirm and log meal','primary','check')}</div>`:'<p>Add the foods and portions you can confirm. Nothing gets logged until you approve it.</p>'}</div>`;}
function logForm(){const s=ui.nutrition;return `${dashboard('nutrition',s.editMeal?'Edit meal.':'Log a meal.','Check the portions before you log.')}<p class="cc-privacy">Log date: <strong>${dayName(s.logDate??logDay(),{weekday:'short',day:'numeric',month:'short',year:'numeric'})}</strong></p>${tabs('nutrition')}${photoDrop(s)}<form class="cc-panel" data-cc-form="describe"><label class="cc-field"><span>Describe weighed foods</span><textarea name="description" maxlength="500" rows="2" placeholder="150 g cooked rice + 100 g roasted chicken breast">${esc(s.text)}</textarea></label><p>List one item per line, comma or +. Use grams when you know them. Try “3 roties” and KAI will ask for their total weight.</p><button type="submit" class="cc-btn soft">Match foods</button></form><form class="cc-panel" data-cc-form="food"><strong>${s.editFood==null?'Add from the food list':'Edit a food'}</strong><div class="cc-fields">${opt('fdc','Food',foods.map(x=>[x[0],x[1]]),{fdc:s.plate[s.editFood]?.fdc||s.fdcSuggestion})}${number('grams','Edible weight · g',{grams:s.plate[s.editFood]?.grams},1,4000,.1,true)}</div><button type="submit" class="cc-btn soft">${s.editFood==null?'Add to plate':'Update item'}</button></form><details class="cc-panel" ${s.editFood!=null&&!s.plate[s.editFood]?.fdc?'open':''}><summary>${s.editFood!=null&&!s.plate[s.editFood]?.fdc?'Edit label entry':'Add a food from its nutrition label'}</summary><form data-cc-form="label" autocomplete="off"><p>Use one basis for all four nutrients. If using a per-serving label, enter the number of servings you ate. Only enter zero when the label says zero.</p><label class="cc-field"><span>Food name</span><input type="text" name="name" maxlength="70" required value="${esc(s.plate[s.editFood]&&!s.plate[s.editFood].fdc?s.plate[s.editFood].name:'')}"></label><div class="cc-fields">${opt('basis','Nutrition values on your label',[['100','Per 100 g'],['serving','Per serving']],{basis:s.plate[s.editFood]?.unit==='serving'?'serving':'100'})}${number('amount','How many grams or servings?', {amount:s.plate[s.editFood]?.grams},.1,4000,.1,true)}${nutrientNames.map((n,i)=>number('v'+i,`${n} · ${i===0?'kcal':'g'}`,{['v'+i]:s.plate[s.editFood]?.values[i]},0,i===0?3000:300,.01,true)).join('')}</div><button type="submit" class="cc-btn soft">${s.editFood==null?'Add label entry':'Update item'}</button></form></details><p role="alert" class="cc-error">${esc(s.issue)}</p>${s.pending&&Object.keys(s.pending).length?button('clear-unadded','Clear unadded fields','quiet'):''}${plate(s)}${button('tab-today','Cancel meal draft','quiet','back')}`;}
const petalColors=['#b8d979','#daea9f','#9ac886','#b6dfa0','#e9dd93','#84be98'];
function mealPetals(items){
 const weighed=items.length&&items.every(x=>x.unit==='g'&&Number.isFinite(x.grams)&&x.grams>0);
 const grams=weighed?items.reduce((a,x)=>a+x.grams,0):0;
 const rows=items.length>6?[...items.slice(0,5),{name:'Other items',grams:items.slice(5).reduce((a,x)=>a+x.grams,0)}]:items;
 const parts=weighed?rows.map((x,i)=>({...x,pct:100*x.grams/grams,color:petalColors[i]})):[];
 return `<section class="cc-meal-art" aria-label="Meal composition"><div class="cc-meal-text"><span class="cc-tag">MEAL COMPOSITION</span><h3>${weighed?`${fmt(grams)} g total`:(items.every(x=>x.unit==='serving')?'Portions in servings':'Mixed portion units')}</h3><p>${weighed?'Share of logged weight, not calories.':'Serving entries can’t be compared by weight unless you know their grams.'}</p>${weighed?`<ul class="cc-petal-legend">${parts.map(p=>`<li><i style="--petal:${p.color}"></i><span>${esc(p.name)}</span><strong>${fmt(p.pct)}%</strong></li>`).join('')}</ul>`:''}</div>${weighed?`<svg viewBox="0 0 200 200" aria-hidden="true" class="cc-petal" focusable="false">${parts.map((p,i)=>`<ellipse cx="100" cy="56" rx="${parts.length>4?27:36}" ry="42" fill="${p.color}" transform="rotate(${i*360/parts.length} 100 100)"/>`).join('')}<circle cx="100" cy="100" r="29" fill="#f9faef"/><circle cx="100" cy="100" r="21" fill="none" stroke="#c9d6a6" stroke-width="1"/><path d="M89 103c8-12 16-16 24-16-1 11-8 21-22 22m-4 4 18-17" fill="none" stroke="#356347" stroke-width="2" stroke-linecap="round"/></svg>`:''}</section>`;
}
function mealView(meal){return `${dashboard('nutrition','Meal details.',dayName(meal.date))}${tabs('nutrition')}${mealPetals(meal.items)}<div class="cc-panel"><span class="cc-tag">CONFIRMED LOG · ESTIMATED NUTRITION</span>${valuesHtml(totals(meal.items))}<ul class="cc-foods">${meal.items.map(x=>`<li><div><strong>${esc(x.name)}</strong><small>${fmt(x.grams)} ${x.unit==='serving'?'serving(s)':'g'} · ${x.fdc?`<a href="https://fdc.nal.usda.gov/food-details/${x.fdc}/nutrients" target="_blank" rel="noopener noreferrer">USDA ${x.fdc}</a>`:'Your label entry'}</small></div></li>`).join('')}</ul><div class="cc-actions">${button('edit-meal-'+meal.id,'Edit meal','primary')}${button('tab-today','Back to food log','quiet','back')}</div></div>`;}
function dayRail(){const selected=logDay(),now=date(),anchor=selected>offset(now,-6)?now:selected;return `<nav class="cc-week" aria-label="Food log dates">${Array.from({length:7},(_,i)=>{const d=offset(anchor,i-6),num=Number(d.slice(-2));return `<button type="button" data-cc="date-${d}" ${d===selected?'aria-current="date"':''} aria-label="${dayName(d)}"><span>${dayName(d,{weekday:'short'})}</span><strong>${num}</strong></button>`;}).join('')}</nav>`;}
function nut(){
 const a=db.nut,s=ui.nutrition;if(s.tab==='targets')return targetsView();if(s.tab==='log')return logForm();
 const list=db.meals.filter(x=>x.date===logDay());if(s.tab==='meal'){const meal=list.find(x=>x.id===s.detail);if(meal)return mealView(meal);}
 const sum=totals(list.flatMap(x=>x.items)),{t,stale}=nutTargets();
 return `${dashboard('nutrition','Your food log.',`${phase[a.phase]??'Tracking only'}${a.follow?' · from Fitness':''} · ${logDay()===date()?'today':esc(logDay())}`)}${dayRail()}<div class="cc-day cc-date-tools"><label>Log date <input name="log-day" type="date" required value="${esc(logDay())}" max="${date()}"></label>${logDay()!==date()?button('current-day','Today','quiet'):''}<div>${button('tab-targets','Targets','quiet')}${button('edit','Edit setup','quiet','settings')}</div></div><article class="cc-panel cc-day-summary"><div class="cc-between"><div><span class="cc-tag">${dayName(logDay(),{weekday:'short',day:'numeric',month:'short'})}</span><h3>Daily totals</h3></div>${button('new-meal','Log food','primary','plus')}</div>${list.length?`${valuesHtml(sum)}<p><strong>Next step:</strong> For a meal you eat often, note the cooked weight of your usual serving. That makes repeat entries easier to compare.</p>`:'<p>No totals until you log a meal.</p>'}${t?`<p>Starting targets: <strong>${fmt(t.kcal)} kcal · ${fmt(t.protein)} g protein</strong> / day</p>`:''}${stale?`<p>Your Fitness phase changed or is no longer shared.</p>${button('edit','Review targets','soft')}`:''}</article>${list.length?`<section class="cc-recent cc-panel" aria-label="Meals logged"><span class="cc-tag">MEALS / ${list.length} LOGGED</span>${list.map((x,i)=>`<article class="cc-meal-row"><div><strong>Meal ${i+1}</strong><p class="cc-meal-items">${x.items.slice(0,3).map(n=>esc(n.name)).join(' · ')}${x.items.length>3?` + ${x.items.length-3} more`:''}</p></div><div>${button('detail-meal-'+x.id,'View meal','soft','arrow')}${button('edit-meal-'+x.id,'Edit meal','quiet')}${button('remove-meal-'+x.id,'Remove meal','quiet')}</div></article>`).join('')}</section>`:'<p class="cc-empty-note">No meals logged for this date. Confirm an entry to see it here.</p>'}`;
}
function releasePhoto(s){if(s.photo)URL.revokeObjectURL(s.photo);s.photo=null;}
function resetPlate(s){releasePhoto(s);Object.assign(s,{plate:[],text:'',issue:'',editMeal:null,editFood:null,fdcSuggestion:null,pending:{},logDate:null});}
function save(){try{if(db.remember)localRecords.setItem(storekey,JSON.stringify(db));else localRecords.removeItem(storekey);}catch{db.remember=false;}}
function foodItem(f,grams){return {fdc:f[0],name:f[1],grams,base:100,unit:'g',values:f.slice(2,6)};}
const normalize=t=>t.toLowerCase().replace(/[^a-z0-9%]+/g,' ').trim();
function parseText(text){const found=[],unmatched=[];for(const part of text.split(/[,+\n]+/).map(x=>x.trim()).filter(Boolean).slice(0,20)){
 const m=part.match(/^(\d+(?:\.\d+)?)\s*(?:grams?|g)\s+(.+)$/i);const f=m&&foods.find(x=>[normalize(x[1]),...x[6]].includes(normalize(m[2])));if(f&&Number(m[1])>=1&&Number(m[1])<=4000)found.push(foodItem(f,Number(m[1])));else unmatched.push(part);
}return {found,unmatched};}
function status(msg){const el=document.querySelector('#announcer');if(el){el.textContent='';requestAnimationFrame(()=>{el.textContent=msg;});}}
export function mountCoach(root,oldSetup,demo,bot,mountLegacy){
 if(!root||!oldSetup||!demo)return;
 const s=ui[bot];const profile=()=>bot==='fitness'?db.fit:db.nut;
 if(!s.draft&&!profile()&&!s.sample)start(bot);
 function render(focus=false,keepScroll=false){
  oldSetup.hidden=true;demo.hidden=!s.sample;root.classList.toggle('cc-sample-mode',!!s.sample);
  const t=demo.closest('.thread');if(bot==='fitness')t?.classList.toggle('fitness-focus-mode',!!s.sample&&demo.dataset.view==='focus');if(bot==='nutrition')t?.classList.toggle('nutrition-cook-mode',!!s.sample&&!!demo.querySelector('.nut-cook-steps'));
  root.innerHTML=s.sample?`<div class="cc-panel cc-bridge"><span>Fictional sample · not your plan</span>${button('return','Back to my coach','soft','back')}</div>`:s.draft?wizard(bot):`${bot==='fitness'?fit():nut()}<div class="cc-footer">${button('sample','Open sample demo','quiet')}${button('privacy','Privacy & reset','quiet')}</div>${foot()}`;
  root.classList.toggle('cc-sample-mode',!!s.sample);
  if(!s.sample&&s.tab==='log'&&bot==='nutrition'){
   root.querySelector('details.cc-panel')?.classList.toggle('cc-custom',true);
   for(const [key,values] of Object.entries(s.pending??{})){
    const form=root.querySelector(`[data-cc-form="${key}"]`);if(!form)continue;
    if(key==='label'&&form.closest('details'))form.closest('details').open=true;
    for(const field of form.elements)if(field.name&&Object.hasOwn(values,field.name))field.value=values[field.name];
   }
  }
  if(focus){if(!keepScroll)root.closest('.thread-scroll,.messages')?.scrollTo(0,0);(root.querySelector('[data-cc-title]')||root.querySelector('button'))?.focus({preventScroll:true});}
 }
 function take(form){const d=Object.fromEntries(new FormData(form));Object.assign(s.draft,d);for(const k of ['guard','share','follow','remember'])if(form.elements[k])s.draft[k]=form.elements[k].checked;}
 root.addEventListener('change',e=>{
  if(e.target.name==='log-day'){if(e.target.validity.valid&&e.target.value){s.day=e.target.value;render(false,true);root.querySelector('[name=log-day]')?.focus();}return;}
  if(e.target.name!=='photo')return;
  const f=e.target.files?.[0];if(!f)return;
  if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>12*1024*1024){s.issue='Choose a JPEG, PNG or WebP image up to 12 MB.';render(false,true);return;}
  releasePhoto(s);s.photo=URL.createObjectURL(f);s.issue='';render(false,true);status('Photo attached locally. Add the foods and portions below.');
 });
 root.addEventListener('input',e=>{if(e.target.name==='description')s.text=e.target.value;if(s.draft&&e.target.form?.dataset.ccForm==='wizard')take(e.target.form);const form=e.target.form,key=form?.dataset.ccForm;if(bot==='nutrition'&&s.tab==='log'&&['food','label'].includes(key)){const fields=Object.fromEntries(new FormData(form));s.pending??={};const pending=key==='food'?(fields.grams||e.target.name==='fdc'&&fields.fdc):Object.entries(fields).some(([x,v])=>x!=='basis'&&v);if(pending)s.pending[key]=fields;else delete s.pending[key];}});
 root.addEventListener('submit',e=>{
  const kind=e.target.dataset.ccForm;if(!kind)return;e.preventDefault();const form=e.target,d=new FormData(form);
  if(kind==='wizard'){
   take(form);if(s.step<3){s.step++;render(true);return;}
   const a={...s.draft};
   for(const k of ['height','weight','age','time','days'])if(k in a)a[k]=a[k]?Number(a[k]):null;
   if(bot==='fitness'){db.fit=a;db.shared=!!a.share;}else{if(a.follow&&phaseUsed())a.phase=phaseUsed();else a.follow=false;if(a.mode==='track'||a.guard){for(const k of ['age','height','weight','coeff','activity','training'])delete a[k];}db.nut=a;writeSetup('nutrition',{profile:a});}
   db.remember=!!a.remember;save();s.draft=null;s.tab='today';render(true);return;
  }
  if(kind==='workout'&&bot==='fitness'){
   const a=db.fit;if(!a||a.guard||s.tab!=='workout')return;const list=exerciseList(a,s.workout),items=[];
   for(const [i,exercise] of list.entries()){const set=d.get('sets'+i),rep=d.get('reps'+i),load=d.get('load'+i);if(!set&&!rep&&!load)continue;if(!set||!rep){const el=root.querySelector('.cc-error');el.textContent='Enter both sets and reps for an exercise you completed.';return;}items.push({exercise,sets:+set,reps:+rep,load:+load});}
   if(!items.length){root.querySelector('.cc-error').textContent='Add at least one completed exercise before logging.';return;}
   db.workouts.push({id:id(),date:date(),name:`Session ${s.workout%2?'B':'A'}`,items});s.tab='history';save();render(true);return;
  }
  if(bot!=='nutrition'||s.tab!=='log')return;
  if(kind==='describe'){const {found,unmatched}=parseText(String(d.get('description')||''));s.plate.push(...found);s.text=unmatched.join('\n');const roti=unmatched.length===1&&normalize(unmatched[0]).match(/^(?:(?:i (?:had|ate)|had|ate) )?(\d+) (rotis?|roties|chapattis?|chapatis?)$/);s.fdcSuggestion=roti?171844:null;s.issue=roti?`I found ${roti[1]} roti/chapati. What did they weigh in total? I’ve selected the plain commercial reference; a homemade roti or one with added ghee may differ.`:unmatched.length?'Some foods weren’t matched. Add them individually from the food list or your label.':!found.length?'Enter a food and its weight in grams to find a match.':'';s.editFood=null;render(false,true);if(roti)root.querySelector('[name=grams]')?.focus();return;}
  let item;
  if(kind==='food'){const f=foods.find(x=>x[0]===Number(d.get('fdc')));if(!f)return;item=foodItem(f,+d.get('grams'));if(s.fdcSuggestion===f[0])s.text='';s.fdcSuggestion=null;}
  if(kind==='label'){const unit=d.get('basis')==='serving'?'serving':'g';const grams=+d.get('amount');const vals=[0,1,2,3].map(i=>+d.get('v'+i));if(!d.get('name').trim()||(unit==='serving'&&grams>30)||(unit==='g'&&(vals[0]>900||vals.slice(1).some(x=>x>100)||vals.slice(1).reduce((x,y)=>x+y,0)>101))){root.querySelector('.cc-error').textContent='Check the name, basis, portion and label values before adding.';return;}item={name:d.get('name').trim(),grams,unit,base:unit==='g'?100:1,values:vals};}
  if(!item)return;
  if(s.pending)delete s.pending[kind];
  if(s.editFood!=null){s.plate[s.editFood]=item;s.editFood=null;}else s.plate.push(item);
  s.issue='';render(false,true);status('Plate updated. Review the estimate before logging.');
 });
 root.addEventListener('click',e=>{
  const act=e.target.closest('[data-cc]')?.dataset.cc;if(!act)return;
  if(act==='sample'){s.sample=true;if(!profile())s.draft=null;}
  else if(act==='return'){s.sample=false;if(!profile())start(bot);}
  else if(act==='edit'){start(bot,true);if(bot==='nutrition'&&s.draft.follow){if(phaseUsed())s.draft.phase=phaseUsed();else s.draft.follow=false;}}
  else if(act==='back'){take(root.querySelector('form'));s.step=Math.max(0,s.step-1);}
  else if(act==='cancel'){s.draft=null;if(!profile())start(bot);}
  else if(act==='remove-storage'){db.remember=false;save();status('Browser storage disabled. Data stays in this tab until you reload.');}
  else if(act==='privacy'){
   if(bot==='nutrition'&&s.tab==='log'&&(s.plate.length||s.text.trim()||Object.keys(s.pending??{}).length)&&!confirm('Discard this unsaved meal draft and open Privacy & reset?'))return;
   if(bot==='nutrition'&&s.tab==='log'){resetPlate(s);s.tab='today';}
   root.innerHTML=`${dashboard(bot,'Privacy & reset.','These logs stay in this tab or in browser storage if you enabled it.')}<div class="cc-panel"><strong>${db.remember?'Browser storage is on':'Browser storage is off'}</strong><p>${bot==='nutrition'?'Erase your Nutrition setup and saved meals on this browser. Your Fitness dashboard and other specialists are not affected.':'Erase your legacy training coach setup and workouts.'} It can’t be undone.</p></div><div class="cc-actions">${db.remember?button('remove-storage','Turn off browser storage','soft'):''}${button('reset',bot==='nutrition'?'Erase Nutrition data':'Erase training coach data','primary')}${button('tab-today','Keep my data','quiet')}</div>`;root.querySelector('[data-cc-title]').focus();return;
  }
  else if(act==='reset'){
   if(!confirm(bot==='nutrition'?'Erase Nutrition setup and saved meals from this browser?':'Erase legacy training coach data from this browser?'))return;
   if(bot==='nutrition'){db.nut=null;writeSetup('nutrition',null);db.meals=[];resetPlate(s);document.dispatchEvent(new CustomEvent('kai:local-records-erased',{detail:'nutrition'}));}
   else{db.fit=null;db.shared=false;db.workouts=[];}
   if(!db.nut&&!db.fit)db.remember=false;
   save();Object.assign(s,{tab:'today',draft:null,sample:false,day:null});start(bot);status(bot==='nutrition'?'Nutrition data erased.':'Training coach data erased.');
  }
  else if(act.startsWith('tab-')){const tab=act.slice(4);if(!['today','targets','history'].includes(tab))return;if(s.tab==='log'){if((s.plate.length||s.text.trim()||Object.keys(s.pending??{}).length)&&!confirm('Discard this unlogged meal draft?'))return;resetPlate(s);}s.tab=tab;}
  else if(act.startsWith('workout-')){s.workout=Number(act.slice(8));s.tab='workout';s.issue='';}
  else if(act==='current-day'){s.day=date();}
  else if(/^date-\d{4}-\d{2}-\d{2}$/.test(act)){s.day=act.slice(5);render(false,true);root.querySelector(`[data-cc="${act}"]`)?.focus();return;}
  else if(act.startsWith('detail-meal-')){s.detail=act.slice(12);s.tab='meal';}
  else if(act==='new-meal'){resetPlate(s);s.logDate=logDay();s.tab='log';}
  else if(act==='remove-photo'){releasePhoto(s);render(false,true);return;}
  else if(act.startsWith('edit-food-')){s.editFood=Number(act.slice(10));render(false,true);root.querySelector(s.plate[s.editFood].fdc?'[data-cc-form=food] select':'[data-cc-form=label] input')?.focus();return;}
  else if(act.startsWith('remove-food-')){s.plate.splice(Number(act.slice(12)),1);s.editFood=null;render(false,true);return;}
  else if(act.startsWith('edit-meal-')){const x=db.meals.find(x=>x.id===act.slice(10));if(!x)return;resetPlate(s);s.plate=x.items.map(y=>({...y}));s.editMeal=x.id;s.logDate=x.date;s.tab='log';}
  else if(act.startsWith('remove-meal-')){const k=act.slice(12);if(!confirm('Remove this meal from the log?'))return;db.meals=db.meals.filter(x=>x.id!==k);save();}
  else if(act==='clear-unadded'){s.pending={};s.editFood=null;s.issue='';render(false,true);return;}
  else if(act==='log-meal'){if(Object.keys(s.pending??{}).length){s.issue='There are unadded fields. Add the item to the plate or clear the unadded fields before logging.';render(false,true);root.querySelector('.cc-error')?.scrollIntoView({block:'nearest'});return;}if(!s.plate.length||s.editFood!=null){s.issue='Finish reviewing the item before logging.';render(false,true);return;}if(s.text.trim()&&!confirm('Log only the foods on this plate? Unmatched or unconfirmed items in the description will not be included.'))return;const current=db.meals.find(x=>x.id===s.editMeal);if(current)current.items=[...s.plate];else db.meals.push({id:id(),date:s.logDate??logDay(),items:[...s.plate]});resetPlate(s);s.tab='today';save();status('Meal logged. The daily totals have been updated.');}
  else return;
  render(true);
 });
 document.addEventListener('kai:nutrition-chat-saved',()=>{if(root.isConnected)render();},{signal:root.kaiSignal});
 mountLegacy(demo);
 render();
}

// Read-only aggregate for Fitness; caller must check the user's dashboard permission.
export function nutritionDayForFitness(day){
 const meals=db.meals.filter(x=>x.date===day);if(!meals.length)return null;
 const [kcal,protein,carbs,fat]=totals(meals.flatMap(x=>x.items));return {kcal,protein,carbs,fat,mealCount:meals.length};
}
export function setFitnessPhaseForNutrition(value,shared){
 const next=shared&&Object.hasOwn(phase,value)?value:null;
 if(next===dashboardPhase)return;dashboardPhase=next;
 if(!db.nut)ui.nutrition.draft=null;
}

export const nutritionChatContext=()=>({ready:!!db.nut,day:logDay()});
export function nutritionChatMatch(text,grams){
 const roti=/^(?:(?:i\s+)?(?:ate|had|log)\s+)?(\d{1,3})\s*(?:rotis?|roties|chapatis?|chapattis?)\s*[.!]?$/i.exec(text.trim());
 if(roti&&Number(roti[1])>0&&!grams)return {roti:Number(roti[1])};
 if(Number.isFinite(grams)&&grams>=1&&grams<=4000){const ref=foods.find(x=>x[0]===171844);if(ref)return {found:[foodItem(ref,grams)],unmatched:[]};}
 return parseText(text.trim().replace(/^(?:(?:i\s+)?(?:ate|had|log)\s+)/i,''));
}
export function nutritionChatReview(items){const [kcal,protein,carbs,fat]=totals(items);return {kcal:Math.round(kcal),protein:fmt(protein),carbs:fmt(carbs),fat:fmt(fat)};}
export function saveNutritionChatDraft(day,items){if(!items.length||day>date()||!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;if(!db.nut){db.nut={mode:'track',follow:false};writeSetup('nutrition',{profile:db.nut});ui.nutrition.draft=null;}db.meals.push({id:id(),date:day,items:items.map(x=>({...x}))});save();document.dispatchEvent(new Event('kai:nutrition-chat-saved'));return true;}

export function nutritionChatReference(fdc,grams){const food=foods.find(x=>x[0]===fdc);return food&&Number.isFinite(grams)&&grams>=1&&grams<=4000?foodItem(food,grams):null;}

export function nutritionGroqFacts(preferred){
 const d=preferred??db.meals.map(m=>m.date).filter(v=>v<=date()).sort().at(-1)??null;
 const meals=d?db.meals.filter(m=>m.date===d):[];
 const p=db.nut,{t}=p?nutTargets():{};
 return {profile:p?{phase:p.phase,mode:p.mode,activity:p.activity,training:p.training}:null,
  targets:t?{energy:Math.round(t.kcal),protein:Math.round(t.protein)}:null,date:d,count:meals.length,totals:d?nutritionDayForFitness(d):null,
  items:meals.slice(-3).flatMap(m=>m.items??[]).slice(0,8).map(({name,grams,unit})=>({name,grams,unit}))};
}
