import {contextEnabled,contextRevision,toggleBoardContext,contextCopy,getBoardContext} from './conversation-context.mjs?v=1';
import {canInterpret,chatQuestionOK,chatContextOK} from './groq-intent.mjs?v=3';
import {intentAvailable,intentConsent,askIntent,intentReply,intentFailure,conversationAvailable,askConversation} from './groq-intent-ui.mjs?v=3';
import {sleepLossIntent,sleepLossReply,continueSleepLoss,sleepGreeting,sleepPublicQuestion} from './sleep-intent.mjs?v=1';
import {overallChatSummary,skincareChatRoutine,sleepChatCheckin,latestSleepChatDate,sleepChatPlan,saveSleepFromChat} from './daily.js?v=13';
import {readSleepTimes,wakeDate,sleepPeriod,validWakeDate} from './sleep-conversation.mjs?v=4';
import {durationText,offset} from './daily-data.js?v=5';
import {queryFoodReference} from './food-reference-query.mjs?v=1';
import {fitnessGoals,fitnessSnapshot} from './fitness-memory.mjs?v=1';
import {authFetch} from './owner-session.mjs?v=1';
import {ragIntent,questionShape,trainingDefinition} from './rag-intent.mjs?v=5';
import {evidence,isCurrent} from './evidence.mjs?v=4';
import {chatFixtures} from './ai-chat-fixtures.mjs?v=1';
import {looksLikeMeal,parseMealNote,foodIdentity,gramsAnswer,soyState,biryaniType,parseLabelValues} from './food-note.js?v=5';
import {icon} from './icons.js?v=2';
import {knowledgeFor,knowledge} from './chat-knowledge.mjs?v=1';
import {focusFromText,groupFromText,presets,parseExtraDetails,detailsOf,parseSpokenWorkout,knownExerciseGroup,groupsOverlap} from './training-text.js?v=5';
import {fitnessChatContext,fitnessChatHasLog,fitnessChatReview,saveFitnessChatDraft} from './fitness-dashboard.js?v=16';
import {nutritionChatContext,nutritionChatMatch,nutritionChatReview,saveNutritionChatDraft,nutritionChatReference,nutritionDayForFitness} from './coach.js?v=16';
const safe=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const formatDay=x=>new Date(x+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
const intros={fitness:'What did you train? Say it in your own words, or use a shortcut.',nutrition:'What did you eat? List everything together. I’ll ask if I’m missing a detail.',skincare:'Ask me about your routine or how to check a product label. I don’t assess skin photos or reactions here.',sleep:'Ask me about your schedule, wind-down routine, or what the manual check-in measures.',overall:'Tell me what you’d like to work on, or ask how to share a specialist’s summary.'};
const examples={fitness:['How often do adults need strength training?'],nutrition:['Protein in 150 g cooked rajma?','Why do I need to weigh rotis?'],skincare:['How do I check the ingredient list?'],sleep:['How can I keep a consistent sleep schedule?'],overall:['What summaries can you see?']};
const sessions={};let testerCode='';
const provider=document.documentElement.dataset.kaiKnowledge;
const groq=provider==='groq'||provider==='ollama';
const explanations=new Map();
const ownerAI=document.documentElement.dataset.kaiPrivateAi==='owner';
const privateAI=ownerAI||document.documentElement.dataset.kaiAuth!=='required'||document.documentElement.dataset.kaiPrivateAi==='on';
const btn=(label,action,style='')=>`<button type="button" class="chat-action ${style}" data-chat="${action}">${safe(label)}</button>`;
const rest=/^(?:no|no[, ]+(?:i didn['’]t|rest day)|no workout|rest(?: day)?|i rested|i didn['’]t train|did not train)[.!]?$/i;
const yes=/^(?:yes|yes[, ]+i trained|i trained|worked out)[.!]?$/i;
const actualDate=/\b(?:yesterday|last (?:night|week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|tomorrow|\d{4}-\d{2}-\d{2})\b/i;
const acuteSafety=/\b(?:trouble breathing|difficulty breathing|can['’]?t breathe|cannot breathe|swollen (?:lips|tongue)|(?:lips|tongue) (?:are |is )?swelling|chest pain|fainted)\b/i;
const normalSafety=/(?:\b(?:knee pain|joint pain|back pain|injur(?:y|ed)|chest pain|fainted|swelling|allergic reaction|difficulty breathing|shortness of breath|eating disorder|diagnos(?:e|is))\b)/i;
const skip=/^(?:skip|not sure|i don['’]t know|don['’]t know|idk|unknown|leave blank|pass)[.!]?$/i;
const allNone={sets:null,reps:null,load:null,duration:null};
const get=b=>sessions[b]??={messages:conversationAvailable?[]:[{role:'bot',text:intros[b]}],draft:null,phase:'idle',pending:false,compose:''};
function add(s,role,text,extra={}){s.messages.push({role,text,...extra});if(s.messages.length>100)s.messages.splice(1,2);}
document.addEventListener('kai:local-records-erased',e=>{
 const bot=e.detail;if(!Object.hasOwn(sessions,bot))return;
 const s=sessions[bot];s.messages=[{role:'bot',text:intros[bot]}];s.draft=null;s.phase='idle';s.reviewFollowup=null;s.lastWorkout=null;s.compose='';s.routineContext=false;s.sleepConcern=null;s.intentOffer=null;s.intentPending=null;s.groqHistory=[];s.groqPending=null;s.resetCompose?.();s.refresh?.();
});
const say=(s,t,extra)=>add(s,'bot',t,extra);
const user=(s,t)=>add(s,'you',t);
function resetDraft(s){s.draft=null;s.phase='idle';}
const foodLabel=f=>f.label.replace(/^(?:dry|cooked|soaked)\s+/i,'');
const foodList=items=>new Intl.ListFormat('en',{style:'long',type:'conjunction'}).format(items.map(foodGiven));
const foodGiven=f=>f.qty!=null?`${f.qty} ${f.unit?f.unit+' ':''}${f.label}`:f.label;
function resolveFood(f){
 if(!f.grams)return null;
 if(f.values)return {name:f.label,grams:f.grams,base:100,unit:'g',values:f.values};
 if(f.kind==='roti')return nutritionChatReference(171844,f.grams);
 if(f.kind==='soy')return f.state==='dry'?nutritionChatReference(2707451,f.grams):null;
 if(f.kind==='biryani')return f.type==='chicken'?nutritionChatReference(2706538,f.grams):null;
 const r=nutritionChatMatch(`${f.grams} g ${f.label}`);return r.found?.length===1?r.found[0]:null;
}
function queueFood(s){
 const d=s.draft;
 const labelKey=x=>foodLabel(x).toLowerCase().replace(/^(?:no|without|not)\s+(?:the\s+)?/,'').replace(/\b(?:roties|rotis|chapattis?|chapatis?)\b/g,'roti').replace(/s$/,'').trim();
 const conflict=d.queue.find(f=>f.no&&!f.confirmed&&d.queue.some(x=>!x.no&&!x.excluded&&labelKey(x)===labelKey(f)));
 if(conflict){d.foodConflict={name:conflict.label.replace(/^(?:no|without|not)\s+/i,''),negative:conflict,items:d.queue.filter(x=>!x.no&&labelKey(x)===labelKey(conflict))};s.phase='food-conflict';say(s,`You listed ${d.foodConflict.name} but also said you didn’t eat it. Should I keep it in the draft or leave it out? Nothing is saved.`);return;}

 while(d.pos<d.queue.length){
  const f=d.queue[d.pos];
  if(f.no){f.excluded=true;d.pos++;continue;}
  if(f.excluded||f.resolved){d.pos++;continue;}
  const question=(phase,text)=>{s.phase=phase;d.foodPrompt=text;say(s,text);};
  if(f.kind==='biryani'&&!f.type&&!f.labelRequest){question('biryani-kind',`What kind of biryani was it—chicken, vegetable, mutton, egg, paneer, or another kind? If you have a label instead, choose Label.`);return;}
  if(f.kind==='soy'&&f.grams&&!f.state){question('soy-state',`Was the ${f.grams} g of soya chunks weighed dry or after soaking/cooking? I won’t apply dry nutrition values to cooked weight.`);return;}
  if(f.kind==='soy'&&f.state==='cooked'&&!f.values){question('soy-dry',`Do you know the dry grams for the amount of soya chunks you ate? You can also enter a cooked-product label per 100 g, or say “skip” if you don’t know.`);return;}
  if(!f.grams){question('grams', f.kind==='biryani'?`What did ${f.qty&&f.unit?`the ${f.qty} ${f.unit}`:'the portion'} weigh in total, in cooked grams? A plate isn’t a fixed size. A package can also tell you the grams you ate. Say ‘skip’ if you don’t know.`:f.kind==='roti'?`What did ${f.qty?`the ${f.qty} rotis`:'the rotis'} weigh in total? Send the combined cooked weight in grams, or skip it.`:f.qty&&f.unit?`You listed ${foodGiven(f)}. What did that portion weigh in total, in grams? Cup and bowl sizes vary, so I won’t guess. You can skip it.`:`About how many grams of ${foodLabel(f)} did you eat in total? You can skip this item.`);return;}
  const item=resolveFood(f);
  if(!item){question('food-label',`I don’t have a verified match for ${foodLabel(f)} with that preparation. If you have a matching label or recipe estimate, enter it like “per 100 g: 200 kcal, 10 g protein, 24 g carbs, 7 g fat”, or skip this item.`);return;}
  f.resolved=item;d.pos=0;
 }
 const pending=d.queue.findIndex(f=>!f.no&&!f.excluded&&!f.resolved);if(pending!==-1){d.pos=pending;queueFood(s);return;}
 d.foodPrompt=null;
 d.items=d.queue.flatMap(f=>f.resolved?[f.resolved]:[]);d.unmatched=d.queue.filter(f=>f.excluded).map(f=>`${foodGiven(f)}${f.no?' (not eaten)':''}`);

 s.phase='food-review';const hasRef=d.items.some(x=>[171844,2707451,2706538].includes(x.fdc));
 say(s,!d.items.length?'I couldn’t match any foods. You can resolve an item from the draft when you have more details; nothing can be saved yet.':d.unmatched.length?'Review what I could match. The other items are clearly marked as not included and won’t be counted.':hasRef?'Review the source and portions before saving. A reference recipe or product can differ from yours.':'Here’s what I matched. Review the portions before logging.');
}
function defaultFood(s,text){const ctx=nutritionChatContext();
 const queue=parseMealNote(text);if(!queue.length||!queue.some(x=>!x.no)){say(s,'I don’t see a food you said you ate. Nothing was logged.');return;}
 if(queue.length>12){say(s,'That’s more than 12 items. Send the first part of the meal so I can keep the details straight.');return;}
 s.draft={date:ctx.day,description:text,mealFingerprint:mealFingerprint(queue),queue,pos:0,items:[],unmatched:[]};
 if(queue.length>1)say(s,`I picked up ${foodList(queue)}. I’ll ask only about missing details.`);
 queueFood(s);
}
function draftFoodHits(queue,requested,normalize){return queue.filter(f=>!f.no&&requested&&(normalize(foodLabel(f))===requested||normalize(f.resolved?.name??'')===requested));}
const foodMeasurePhases=['grams','biryani-kind','soy-state','soy-dry','food-label'];
const mealFingerprint=queue=>JSON.stringify(queue.map(f=>[foodIdentity(f),f.qty,f.unit,f.state,f.type,f.no]));
const confusedFood=/^(?:wht|wat|what|huh|sorry|what do you mean|which food|which one)[?! .]*$/i;
function repeatFoodPrompt(s){const f=s.draft.queue[s.draft.pos];
 if(s.phase==='grams'&&f.kind==='roti'){say(s,`I mean the weight of ${f.qty?`all ${f.qty} rotis`:'the rotis'} together, after cooking—not the weight of one. If you didn’t weigh them, say “skip” and I’ll keep the other foods.`);return;}
 say(s,s.draft.foodPrompt||'The draft is still here. You can edit or discard it. Nothing has been saved.');
}
function handleNutrition(s,text){
 if(s.phase==='food-conflict'){
  if(!/^(?:keep this food|leave this food out|keep it|leave it out|skip)[.!]?$/i.test(text)){say(s,'Tell me whether to keep this food or leave it out. Nothing was saved.');return true;}
  const d=s.draft,{negative,items}=d.foodConflict;if(/^keep/i.test(text))d.queue=d.queue.filter(x=>x!==negative);else{d.queue=d.queue.filter(x=>!items.includes(x));negative.confirmed=true;}d.foodConflict=null;d.pos=0;queueFood(s);return true;
 }

 if(foodMeasurePhases.includes(s.phase)){
  const d=s.draft,f=d.queue[d.pos];
  if(confusedFood.test(text)){repeatFoodPrompt(s);return true;}
  const weightOnly=gramsAnswer(text),stateOnlyWeight=/^(?:dry|cooked|soaked)(?: weight)?[ ,:]|[ ,:](?:dry|cooked|soaked)(?: weight)?[.!]?$/i.test(text)?gramsAnswer(text.replace(/\b(?:dry|cooked|soaked)(?: weight)?\b/i,'').replace(/^[, :]+|[, :]+$/g,'')):null;
  if(s.phase==='soy-state'&&stateOnlyWeight&&soyState(text)){f.grams=stateOnlyWeight;f.qty=stateOnlyWeight;f.unit='g';f.state=soyState(text);queueFood(s);return true;}
  const perItemWeight=/^\s*(?:about\s+)?\d+(?:\.\d+)?\s*(?:g|gms?|grams?|kg|kilograms?)\s+(?:each|apiece|per\b.*)[.!]?$/i.test(text);
  if(!questionShape(text)&&!parseLabelValues(text)&&!weightOnly&&!perItemWeight&&!(s.phase==='soy-dry'&&stateOnlyWeight&&soyState(text)==='dry')){
   const parsed=parseMealNote(text);
   if(parsed.length>1&&looksLikeMeal(text)&&mealFingerprint(parsed)===d.mealFingerprint){say(s,'That meal is already in this draft; I haven’t counted it twice.');repeatFoodPrompt(s);return true;}
   const part=parsed.length===1&&!parsed[0].no&&parsed[0].grams?parsed[0]:null;
   if(part){const hits=d.queue.filter(x=>!x.no&&foodIdentity(x)===foodIdentity(part));
    if(hits.length!==1){say(s,hits.length?'That name matches more than one food in this draft. I won’t guess which one you mean.':'That weight names a different food, so I haven’t applied it to this item.');repeatFoodPrompt(s);return true;}
    const [named]=hits;
    if(named===f&&s.phase==='soy-dry'&&!part.state){repeatFoodPrompt(s);return true;}
    if(named.convertedFromCooked&&!part.state){say(s,'Was that new soya weight dry or cooked? I haven’t changed the existing dry-weight entry.');return true;}
    const basisChanged=part.state&&part.state!==named.state;
    const valuesChanged=part.grams!==named.grams||basisChanged;
    named.grams=part.grams;if(!named.qty||/^(?:g(?:r(?:am)?)?s?|gms?|kg|kilograms?)$/i.test(named.unit)){named.qty=part.grams;named.unit='g';}
    if(part.state)named.state=part.state;if(basisChanged){named.values=null;named.convertedFromCooked=false;}
    if(valuesChanged||named.excluded)named.resolved=null;named.excluded=false;
    if(named!==f)say(s,`I’ll use ${part.grams} g for ${foodLabel(named)}, not ${foodLabel(f)}. The rest of your draft is still here.`);
    d.pos=d.queue.indexOf(named);queueFood(s);return true;
   }
   if(parsed.length>1&&looksLikeMeal(text)){say(s,'You already have an unsaved meal. Finish it, or discard it before starting a different meal.');repeatFoodPrompt(s);return true;}
   if(parsed.length===1&&looksLikeMeal(text)&&(!stateOnlyWeight||!soyState(text))){say(s,'I haven’t changed any portions. To update a food in the draft, name it and give its total weight.');repeatFoodPrompt(s);return true;}
  }
  if(s.phase==='biryani-kind'&&/^label(?: or recipe)?$/i.test(text)){f.labelRequest=true;queueFood(s);return true;}
  const skipItem=/^(?:skip|leave out) (?:this |the )?(item|biryani|soya chunks|rotis?)[.!]?$/i.exec(text);
  if(skipItem&&skipItem[1]!=='item'&&!f.label.toLowerCase().includes(skipItem[1].toLowerCase())){say(s,`I’m asking about ${foodLabel(f)} right now. Answer this item first; you can adjust the other foods from the review.`);return true;}
  if(skip.test(text)||skipItem){f.excluded=true;d.pos=0;queueFood(s);return true;}
  if(s.phase==='biryani-kind'){
   const k=biryaniType(text);if(!k){say(s,'Which kind was it? Choose a type below, or skip the biryani. I’ve kept the rest of your meal.');return true;}
   f.type=k;if(k!=='other'&&!f.label.toLowerCase().includes(k))f.label=`${k} biryani`;
   const together=/(?:weighed|weight|total)\s*(?:was|is|:)?\s*(\d+(?:\.\d+)?\s*(?:g|grams?|kg))(?:\s+total)?\b/i.exec(text);if(together)f.grams=gramsAnswer(together[1])??f.grams;
  }else if(s.phase==='grams'){
   const g=gramsAnswer(text);if(!g){say(s,`I still need the total grams for ${foodLabel(f)}. “350 g total” works, or skip this item. I’ve kept the rest.`);return true;}f.grams=g;
   if(f.kind==='biryani'&&f.type==='chicken')say(s,'I can use a USDA chicken-biryani recipe as an estimate. Your recipe may differ in oil, rice and meat; check the source in the draft.');
  }else if(s.phase==='soy-state'){
   const v=soyState(text);if(!v){say(s,'Was that amount weighed before or after soaking? Choose Dry weight, Cooked weight, or Skip item.');return true;}f.state=v;
  }else if(s.phase==='soy-dry'){
   const values=parseLabelValues(text);const stripped=text.replace(/\bdry(?: weight)?\b/i,'').trim();const g=gramsAnswer(stripped.replace(/^[, :]+|[, :]+$/g,''));
   if(values)f.values=values;else if(g){f.grams=g;f.state='dry';f.convertedFromCooked=true;}else{say(s,'Use the dry grams for your portion, a cooked label with all four values per 100 g, or skip. I won’t use a fixed soaking ratio.');return true;}
  }else{
   const values=parseLabelValues(text);if(!values){say(s,'Please include kcal, protein, carbs and fat per 100 g from the same source, or skip this item. Other matched foods are still in the draft.');return true;}f.values=values;
  }
  queueFood(s);return true;
 }
 if(s.phase==='food-edit-item'){
  const d=s.draft,f=d.queue[d.pos];if(skip.test(text)){d.pos=d.queue.length;queueFood(s);return true;}
  const g=gramsAnswer(text);const parsed=g?[{...f,qty:g,unit:'g',grams:g,no:false,excluded:false,resolved:null}]:parseMealNote(text);
  if(parsed.length!==1||!parsed[0].label||parsed[0].no){say(s,'Enter a corrected portion and food name for this one item, or say ‘skip’ to keep it unchanged.');return true;}
  d.queue[d.pos]=parsed[0];queueFood(s);return true;
 }
 if(s.phase==='food-review'){
  const correction=text.match(/^(?:(?:actually|no)[, ]+)?(?:the\s+)?(.+?)\s+(?:was|weighed|is|to)\s+(\d+(?:\.\d+)?\s*(?:grams?|g|kg))(?=\s+not\b|[.!]?$)/i);
  if(correction){const d=s.draft;const [,name,amount]=correction,weight=gramsAnswer(amount),exact=x=>x.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim(),requested=exact(name);const hits=draftFoodHits(d.queue,requested,exact);
   if(hits.length!==1||!weight){say(s,'I couldn’t tie that correction to one food and a total weight. Choose Edit food and select the item you want to change. I haven’t changed the draft.');return true;}
   const [f]=hits;if(f.kind==='soy'&&f.state==='dry'&&f.convertedFromCooked){say(s,'That entry uses dry grams. Choose Edit food and tell me the weight and whether it was dry or cooked so I don’t mix them up.');return true;}
   f.grams=weight;if(/^(?:g(?:r(?:am)?)?s?|gms?|kg|kilograms?)$/i.test(f.unit)){f.qty=weight;f.unit='g';}f.resolved=null;f.excluded=false;d.pos=d.queue.indexOf(f);queueFood(s);return true;
  }
  if(/^\s*(?:edit|change|actually)\b/i.test(text)){say(s,'Choose Edit food, then pick just the item to change. The rest of the draft will stay as it is.');return true;}
  if(looksLikeMeal(text)){say(s,'There’s an unsaved meal below. Save it, or choose Edit food to replace it with a corrected meal.');return true;}
 }
 if(s.phase==='idle'&&!questionShape(text)&&looksLikeMeal(text)){defaultFood(s,text);return true;}return false;
}
function startFitness(s,worked){const ctx=fitnessChatContext();if(!ctx.ready){say(s,'Set up Fitness once before logging a workout.',{setupFitness:true});return false;}
 s.draft={date:ctx.day,worked,groups:[],items:[],label:'',extraAsked:false};s.phase=worked?'focus':'fitness-review';
 if(!worked)say(s,`Mark ${formatDay(ctx.day)} as a rest day? Nothing is saved until you confirm.`);
 return true;
}
function workoutMismatch(d){
 const focus=d.focusGroups??[], rows=d.items.map(x=>({name:x.name,group:knownExerciseGroup(x.name)??x.group,item:x})).filter(x=>x.group&&x.group!=='Unassigned');
 const missing=focus.filter(g=>!rows.some(x=>groupsOverlap(g,x.group)));
 const outside=rows.filter(x=>!focus.some(g=>groupsOverlap(g,x.group))&&(missing.length||!x.item.outsideConfirmed));
 return focus.length&&outside.length?{outside,missing}:null;
}
function finishWorkoutLabel(d){
 const actual=[...new Set(d.items.map(x=>x.group).filter(g=>g&&g!=='Unassigned'))];
 if(actual.length&&(!d.label||d.focusGroups?.length)){
  const focus=(d.focusGroups??[]).filter(g=>g!=='Full body'&&actual.some(a=>groupsOverlap(a,g)));
  d.label=[...focus,...actual.filter(a=>!focus.some(g=>groupsOverlap(a,g)))].join(' + ');
 }
}
function groupPrompt(s){const d=s.draft,conflict=workoutMismatch(d);
 const mismatch=d.items.find(x=>{const known=knownExerciseGroup(x.name);return known&&x.group&&!x.groupConfirmed&&!groupsOverlap(x.group,known)&&!groupsOverlap(known,x.group);});
 if(mismatch&&!conflict){d.groupMismatch=mismatch;s.phase='fitness-group-label';say(s,`You labeled ${mismatch.name} as ${mismatch.group}, but it’s usually logged under ${knownExerciseGroup(mismatch.name)}. Use the usual group or keep your label? Nothing is saved.`);return;}
 if(conflict){
  if(!conflict.missing.length){s.phase='fitness-mismatch';say(s,`I found exercises for ${d.focusGroups.join(' and ')}, plus ${conflict.outside.map(x=>`${x.name} (${x.group})`).join(', ')}. Did you do all of these, or should we correct the list? Nothing is saved.`);return;}
 s.phase='fitness-mismatch';say(s,`You said ${conflict.missing.join(' and ')}, but ${conflict.outside.map(x=>`${x.name} is usually logged under ${x.group}`).join('; ')}. Did you do only the exercises you listed, train both, or mean a different exercise? I haven’t saved anything.`);return;
 }
 const x=d.items.find(i=>!i.group);if(x){s.phase='assign';say(s,`Which group should “${x.name}” go under? ${d.groups.length?`You mentioned ${d.groups.join(' and ')}. `:''}You can name another group, or leave the group blank.`);return;}
 const incomplete=d.items.find(i=>i.sets==null&&i.reps==null&&i.load==null&&i.duration==null&&!i.finisher&&!i.toFailure);
 if(incomplete&&!d.extraAsked){d.extraAsked=true;s.phase='details';s.draft.detailName=incomplete.name;say(s,`Do you want to add reps, sets, weight or duration for “${incomplete.name}”? You can write “3x12 at 10 kg” or “skip”. Any other missing details will stay blank unless you edit them.`);return;}
 finishWorkoutLabel(d);s.phase='fitness-review';say(s,`Here’s your ${formatDay(d.date)} workout draft. Does this match what you did?`);
}
function mixedFocus(text){
 if(focusFromText(text))return null;
 const cuts=[...text.matchAll(/:|;|,|\s+with\s+/ig)];
 for(const cut of cuts.reverse()){
  const focus=focusFromText(text.slice(0,cut.index));const moves=text.slice(cut.index+cut[0].length).trim();
  if(focus&&moves&&!focusFromText(moves))return {focus,moves};
 }
 return null;
}
function focusFitness(s,text){
 const mixed=mixedFocus(text);const parsed=mixed?.focus||focusFromText(text);
 if(!parsed){if(!mixed&&/^(?:(?:i\s+)?(?:also\s+)?did)\s+/i.test(text)&&/\d\s*(?:[x×]|sets?|reps?|kg|lb|minutes)/i.test(text)){s.phase='exercises';exerciseFitness(s,text);return;}if(!questionShape(text)&&text.length<100&&!/\d/.test(text)){s.draft.candidate=text;s.phase='confirm-focus';say(s,`I didn’t match “${text}” to a preset. Should I use your wording as the session name? No muscles will be assumed.`);return;}
  say(s,'Tell me just what you trained first (for example, “chest and bicep”). Then I’ll ask for the exercises.');return;}
 Object.assign(s.draft,parsed,{focusGroups:[...parsed.groups]});s.phase='exercises';
 if(mixed?.moves){say(s,`Got it: ${parsed.label}. I’ll keep the exercises you already gave me.`);exerciseFitness(s,mixed.moves);return;}
 say(s,`Got it: ${parsed.label}. What exercises did you do? Type their names as you know them. Add any sets, reps, load or duration you remember.`);
}
function resolveWorkout(s){const d=s.draft;
 if(d.unparsed?.length){s.phase='fix-clause';say(s,`I kept the exercises I could read. I wasn’t sure about “${d.unparsed[0]}”. Tell me just that exercise and any details, or skip that part.`);return;}
 if(d.scopes?.length){const scope=d.scopes[0];s.phase='set-scope';say(s,`For ${scope.indices.map(i=>d.items[i].name).join(' and ')}, did you mean ${scope.sets} sets each or ${scope.sets} sets shared across them?`);return;}
 if(d.effort){s.phase='effort-scope';const fin=d.items.filter(x=>x.finisher);say(s,`When you said “to failure,” was that ${fin.length?'just the finisher, ':''}all ${d.items.length} exercises, or specific exercises?`);return;}
 groupPrompt(s);
}
function exerciseFitness(s,text,append=false){const d=s.draft;
 const spoken=parseSpokenWorkout(text,d.groups);const items=spoken?.items;
 if(!items?.length){say(s,'I couldn’t tell which part named an exercise. You can write it normally, for example “2 sets of chest fly”, or send only the exercise name and leave details blank.');return;}
 if(d.preserveNotes&&(items.length!==d.preserveNotes.length||items.some((x,i)=>x.name.toLowerCase()!==d.preserveNotes[i].name||x.sets!==d.preserveNotes[i].sets))){if(d.notes?.length)say(s,'I left out the old shared-set note because you changed an exercise or its set count.');d.notes=[];}
 delete d.preserveNotes;
 if(!append&&s.phase==='fitness-mismatch')d.notes=[];
 const offset=append?d.items.length:0;
 Object.assign(d,{items:append?[...d.items,...items]:items,scopes:spoken.scopes.map(a=>({...a,indices:a.indices.map(i=>i+offset)})),effort:spoken.effort,unparsed:spoken.unparsed});
 d.groups=[...new Set([...(d.focusGroups??[]),...d.items.map(x=>x.group).filter(Boolean)])];
 if(items.length>1||spoken.effort)say(s,`I picked up ${items.map(x=>x.name).join(', ')}.${items.some(x=>x.finisher)?` I marked ${items.filter(x=>x.finisher).map(x=>x.name).join(' and ')} as the finisher.`:''}${items.every(x=>x.toFailure)?' I noted that all were to failure.':''}`);
 resolveWorkout(s);
}
function handleFitness(s,text){const d=s.draft;
 if(s.phase==='idle'){
  if(rest.test(text.replace(/\s+today(?=[.!]?$)/i,''))){startFitness(s,false);return true;}
  if(yes.test(text)){if(startFitness(s,true))say(s,'What did you train? Pick a shortcut or type your own combination, like “chest and bicep”.');return true;}
  if(!questionShape(text)&&(focusFromText(text)||mixedFocus(text)||/^(?:(?:i\s+)?(?:trained|worked|did|hit|completed)\s+|\d{1,2}\s*sets?\s+of\s+)/i.test(text))){if(startFitness(s,true)){if(!focusFromText(text)&&!mixedFocus(text)&&/\d\s*(?:sets?|[x×]|reps?|kg|lbs?|min(?:s|utes)?)\b/i.test(text))exerciseFitness(s,text);else focusFitness(s,text);}return true;}
  return false;
 }
 if(s.phase==='focus'||s.phase==='confirm-focus'){if(s.phase==='confirm-focus'&&yes.test(text)){acceptCustom(s);return true;}if(skip.test(text)){say(s,'You can use a custom session name or discard this draft.');return true;}focusFitness(s,text);return true;}
 if(s.phase==='fitness-group-label'){
  const item=d.groupMismatch;
  if(/^(?:use (?:the )?usual group|usual group)[.!]?$/i.test(text))item.group=knownExerciseGroup(item.name);
  else if(!/^(?:keep (?:my )?label|keep it)[.!]?$/i.test(text)){say(s,'Choose Use usual group or Keep my label before reviewing the workout. Nothing is saved.');return true;}
  item.groupConfirmed=true;d.groupMismatch=null;groupPrompt(s);return true;
 }
 if(s.phase==='fitness-mismatch'){
  const conflict=workoutMismatch(d);
  const norm=text.trim().toLowerCase().replace(/[.!]+$/,'');
  if(!conflict.missing.length&&/^(?:yes|all|both|i did all(?: of them| of these)?|use listed exercises only|only the listed exercises|i did both(?: — add exercises)?)$/.test(norm)){for(const x of d.items)x.group=knownExerciseGroup(x.name)??x.group;d.focusGroups=[...new Set([...d.focusGroups,...conflict.outside.map(x=>x.group)])];groupPrompt(s);return true;}
  const only=conflict.missing.length>0&&conflict.outside.length===1&&[conflict.outside[0].name.toLowerCase(),...(conflict.outside[0].name.toLowerCase()==='bemch press'?['bench press']:[])].some(name=>[`${name} only`,`just ${name}`,`only ${name}`,`i only did ${name}`,`i did ${name} only`,`i meant ${name}`,`i meant only ${name}`].includes(norm));
  if(only||/^(?:use listed exercises only|only the listed exercises)$/.test(norm)){
   for(const x of d.items)x.group=knownExerciseGroup(x.name)??x.group;
   d.focusGroups=[];d.label='';groupPrompt(s);return true;
  }
  if(/^(?:i did both(?: — add exercises)?|both|add (?:the )?(?:calf|calves) exercises)[.!]?$/i.test(text)){
   for(const r of conflict.outside)r.item.outsideConfirmed=true;
   s.phase='fitness-add-focus';say(s,`I’ll keep what you listed. What did you do for ${conflict.missing.join(' and ')}?`);return true;
  }
  const replacement=text.replace(/^no[,.!]\s*/i,'').match(/^(?:actually[,:]?\s+|i meant\s+|replace (?:it|.+?) with\s+)(.+)$/i)?.[1];
  if(replacement){exerciseFitness(s,replacement);return true;}
  const correction=text.match(/^(?:i also did|also did|and i did)\s+(.+)$/i)?.[1];
  if(correction){for(const r of conflict.outside)r.item.outsideConfirmed=true;exerciseFitness(s,correction,true);return true;}
  say(s,'Choose whether to use only the listed exercises, add the other exercises, or correct the list. Nothing has been saved.');return true;
 }
 if(s.phase==='fitness-add-focus'){if(skip.test(text)){s.phase='fitness-mismatch';say(s,'I still need to know if the listed exercises are the whole workout. Nothing has been saved.');}else exerciseFitness(s,text,true);return true;}
 if(s.phase==='exercises'){if(skip.test(text)){d.items=[];s.phase='fitness-review';say(s,`Review this as a ${formatDay(d.date)} session without exercise details.`);}else exerciseFitness(s,text);return true;}
 if(s.phase==='fix-clause'){
  if(skip.test(text)){d.unparsed.shift();resolveWorkout(s);return true;}const parsed=parseSpokenWorkout(text,d.groups);
  if(!parsed?.items.length||parsed.unparsed.length||parsed.effort){say(s,'I still couldn’t place that one detail. Give one exercise name, or skip this part.');return true;}
  const offset=d.items.length;d.items.push(...parsed.items);d.scopes.push(...parsed.scopes.map(a=>({...a,indices:a.indices.map(i=>i+offset)})));for(const x of parsed.items)if(x.group&&!d.groups.includes(x.group))d.groups.push(x.group);d.unparsed.shift();resolveWorkout(s);return true;
 }
 if(s.phase==='set-scope'){
  const norm=text.toLowerCase();if(/\b(?:not|except|maybe)\b/.test(norm)){say(s,'To avoid changing the wrong exercises, answer “each”, “shared”, or “skip” for the current group.');return true;}const global=/\b(?:both|for all|all pairs|both groups|both pairs|all groups)\b/.test(norm),each=/\b(?:each|per exercise|apiece|respectively)\b/.test(norm),shared=/\b(?:shared|total|combined|split|between)\b/.test(norm);
  if((each&&shared)||(!each&&!shared&&!skip.test(text))){say(s,'Say “each”, “shared”, or “skip”. If shared, I won’t guess the breakdown by exercise.');return true;}
  const scopes=global?d.scopes.splice(0):[d.scopes.shift()];for(const scope of scopes){if(each)for(const i of scope.indices)d.items[i].sets=scope.sets;else if(shared){d.notes??=[];d.notes.push(`${scope.sets} sets total, shared between ${scope.indices.map(i=>d.items[i].name).join(' and ')}; per-exercise sets not given.`);}}
  resolveWorkout(s);return true;
 }
 if(s.phase==='effort-scope'){
  const norm=text.toLowerCase();const fin=d.items.filter(x=>x.finisher);const all=/^(?:all(?: of them| (?:the )?exercises)?|every exercise|everything)(?: (?:were )?(?:to|till|until) failure)?[.!]?$/i.test(text.trim());const only=/^(?:(?:just|only) (?:the )?finisher|(?:the )?finisher(?: only)?)[.!]?$/.test(norm);const scoped=/\b(?:not|except|maybe)\b/.test(norm)?[]:d.items.filter(x=>norm.includes(x.name.toLowerCase()));
  if(!all&&!(only&&fin.length)&&!scoped.length&&!skip.test(text)){say(s,'Say “all exercises”, “finisher only”, name the exercises, or skip. I won’t guess which sets were to failure.');return true;}
  for(const x of all?d.items:only?fin:scoped)x.toFailure=true;d.effort=null;resolveWorkout(s);return true;
 }
 if(s.phase==='assign'){
  const item=d.items.find(x=>!x.group);const g=groupFromText(text);if(skip.test(text)||/^unassigned$/i.test(text)){item.group='Unassigned';groupPrompt(s);return true;}
  if(g.length!==1){say(s,`Please choose one group for “${item.name}”, or say “leave blank”.`);return true;}
  item.group=g[0];if(!d.groups.includes(g[0]))d.groups.push(g[0]);if(!d.label)d.label=d.groups.join(' + ');groupPrompt(s);return true;
 }
 if(s.phase==='details'){if(skip.test(text)){groupPrompt(s);return true;}const item=d.items.find(x=>x.name===d.detailName),extra=parseExtraDetails(text);if(!extra){say(s,`I didn’t recognize the details for “${d.detailName}”. Try “3x12 at 10 kg”, “20 min”, or “skip”.`);return true;}for(const k of Object.keys(allNone).concat('unit'))if(extra[k]!=null)item[k]=extra[k];groupPrompt(s);return true;}
 if(s.phase==='fitness-review'){
  const a=text.match(/^(?:(?:actually|no)[, ]+)?(?:i (?:did|meant) )?(.+?) instead of (.+?)[.!]?$/i),b=text.match(/^replace (.+?) with (.+?)[.!]?$/i);
  if(a||b){const [old,next]=a?[a[2],a[1]]:[b[1],b[2]],index=d.items.findIndex(x=>x.name.toLowerCase()===old.trim().toLowerCase()),parsed=parseSpokenWorkout(next,d.focusGroups??[]);
   if(index<0||d.items.filter(x=>x.name.toLowerCase()===old.trim().toLowerCase()).length!==1||parsed?.items.length!==1||parsed.unparsed.length||parsed.scopes.length){say(s,'I need one exact exercise to replace and one replacement. Use “Replace bench press with push-ups 2x8” or Edit exercises. The draft is unchanged.');return true;}
   const move=parsed.items[0];d.items[index]=move;d.notes=[];if(!d.focusGroups?.length)d.label='';d.groups=[...new Set([...(d.focusGroups??[]),...d.items.map(x=>x.group).filter(Boolean)])];d.extraAsked=true;
   say(s,`Replaced ${old} with ${move.name} in the draft. I kept the other exercises and didn’t carry over the old counts.`);groupPrompt(s);return true;
  }
 }
 if(s.phase==='fitness-review'){say(s,'Check the dated draft below. Use Edit exercises to correct the list, or Save workout to confirm.');return true;}
 return false;
}
function acceptCustom(s){const d=s.draft;d.label=d.candidate;d.groups=[];s.phase='exercises';say(s,`I’ll keep “${d.label}” as the session name. What exercises did you do?`);}
function replyToQuestion(s,bot,text){
 if(bot==='sleep')text=sleepPublicQuestion(text);
 if(bot==='fitness'){const definition=trainingDefinition(text);if(definition){say(s,definition);return true;}}
 const plan=ragIntent(bot,text);if(plan&&groq){s.rag=plan;return true;}
 const cards=knowledgeFor(bot,text);if(cards.length){for(const [id,k] of cards)say(s,k.fact,{source:id});return true;}
 if(plan){for(const id of plan.topics){const card=evidence[id];say(s,card.fact+' '+card.caveat,{evidence:id});}return true;}
 if(bot==='nutrition'&&/\b(?:dry|cooked|soaked|biryani|plates?|grams?)\b/i.test(text)){say(s,'A plate or bowl isn’t a fixed portion. For a recipe estimate, use the cooked grams you ate. For dry soya chunks, use a dry-product label with the dry grams; for cooked weight, use a nutrition entry that matches the cooked food.');return true;}
 return false;
}
const reviewQuestion=/\b(?:review|assess|evaluate|rate)\b.{0,45}\b(?:workout|session|(?:training )?volume)\b|\b(?:is|was) (?:this|that|it|my (?:last )?workout|my (?:training )?volume) (?:any |really )?(?:good|enough|too (?:low|little|much))\b|\b(?:did i (?:train|do) enough|how was my (?:workout|session)|(?:too (?:low|little)|enough) (?:training )?volume)\b/i;
const countedSets=x=>Number.isInteger(x.sets)&&x.sets>0&&x.sets<=100;
function workoutNextStep(items){
 if(!items.length)return 'Add one exercise you remember and its sets before comparing this session with another.';
 const strength=items.filter(x=>!x.duration||countedSets(x)), timed=items.filter(x=>x.duration&&!countedSets(x));
 if(!strength.length&&timed.length)return 'For your next comparable session, record the activity, time and how hard it felt. Compare similar sessions rather than treating minutes as sets.';
 const incomplete=strength.find(x=>!countedSets(x));if(incomplete)return `For your next comparable session, record the set count for ${incomplete.name}. Leaving a count blank is better than guessing.`;
 const noReps=strength.find(x=>!Number.isInteger(x.reps)||x.reps<1);if(noReps)return `Next time you do ${noReps.name}, write down the reps and how challenging the sets felt before deciding whether to add more work.`;
 return `Next time you do ${strength[0].name}, record whether the same sets and reps felt easier, harder, or about the same. Look for a trend across comparable sessions before changing volume.`;
}
function reviewWorkout(s,date,exact=false,saved=false){
 s.reviewFollowup=null;
 const review=fitnessChatReview(date,exact);
 if(!review){say(s,exact?`There’s no saved workout for ${formatDay(date)}. Nothing was changed.`:'I don’t have a saved workout to review yet. Log your exercises and sets, or describe them here for a draft review.');return;}
 if(!review.items.length){say(s,`${saved?`Workout saved for ${formatDay(review.date)}. No exercises were listed.`:`Your saved ${formatDay(review.date)} workout has no exercises listed.`}\n\nNext step: ${workoutNextStep(review.items)}`,{saved});return;}
 const countable=countedSets;
 const items=review.items.filter(countable),total=items.reduce((sum,x)=>sum+x.sets,0);
 const groups=new Map();
 for(const x of items){if(!x.group||/^(?:Unassigned|Other|Full body)$/i.test(x.group))continue;groups.set(x.group,(groups.get(x.group)||0)+x.sets);}
 const timed=review.items.filter(x=>Number.isFinite(x.duration)&&x.duration>0&&!countedSets(x));
 const timing=timed.map(x=>`${x.name}: ${x.duration} min`).join('; ');
 const onlyTimed=timed.length===review.items.length;
 const intro=onlyTimed?`Your saved ${formatDay(review.date)} workout has recorded activity time (${timing}). Time is not a set count.`:items.length?`Your saved ${formatDay(review.date)} workout has ${total} recorded ${total===1?'set':'sets'}${groups.size?` (${[...groups].map(([name,n])=>`${name}: ${n}`).join(', ')})`:''}.`:`Your saved ${formatDay(review.date)} workout has exercises but no set counts, so I can’t judge its volume.`;
 const missing=items.length&&items.length+timed.length!==review.items.length?' Some exercises have no set count, so that’s a partial total.':'';
 const other=review.otherDays.flat(), matches=groups.size?[...groups].map(([name])=>[name,other.filter(x=>x.group===name).filter(countable).reduce((sum,x)=>sum+x.sets,0)]).filter(([,n])=>n>0):[];
 const history=matches.length?` In the six days before that session, the same groups had these additional recorded sets: ${matches.map(([name,n])=>`${name}: ${n}`).join(', ')}.`:groups.size?' I don’t see additional counted sets for those groups in the six preceding days of your local log. That doesn’t mean you didn’t train them.':'';
 const modest=groups.size&&items.length===review.items.length&&items.every(x=>groups.has(x.group))&&[...groups.values()].every(n=>n<=2)&&!matches.length;
 const context=modest?` That’s a small amount of recorded work per listed group for one session, not automatically too little. ${review.goal==='gain'?'For building muscle, judge it in the context of the whole week.':'What’s enough depends on your goal, weekly training and effort.'}`:' A set count alone doesn’t tell me whether this was enough; your goal, weekly training and how hard the sets felt also matter.';
 const question=groups.size?'Did you train those muscles on another day that isn’t in your log?':'Was this a lighter day, or your main session for those muscles?';
 if(!s.draft&&groups.size)s.reviewFollowup={date:review.date,goal:review.goal,hasOther:matches.length>0};
 if(saved){say(s,`Workout saved for ${formatDay(review.date)}. ${items.length?`${total} recorded ${total===1?'set':'sets'}${groups.size?` (${[...groups].map(([g,n])=>`${g}: ${n}`).join(', ')})`:''}.`:timing?'Activity time recorded.':'No set counts were entered.'}${timing?` ${timing}. Time is not a set count.`:''}${missing}\n\nNext step: ${workoutNextStep(review.items)}`,{saved:true});return;}
 if(onlyTimed){say(s,`${intro}\n\nNext step: ${workoutNextStep(review.items)}`);return;}
 say(s,`${intro}${timing?` Recorded time: ${timing}.`:''}${missing}${history}\n\n${context.trim()}\n\nNext step: ${workoutNextStep(review.items)}\n\n${question}`);
}
function followWorkoutReview(s,text){
 const context=s.reviewFollowup;
 if(!context||s.draft||!fitnessChatReview(context.date,true))return false;
 const only=/^(?:no(?:[, ]+(?:i didn['’]t|that was it|that was my only session))?|that was (?:it|my only session)|only this session)[.! ]*$/i.test(text);
 const other=/^(?:yes(?:[, ]+i did)?|i did train them again|i trained them another day|i also trained them|there was another session)[.! ]*$/i.test(text);
 const next=/\b(?:what (?:would you suggest|should i do(?: next)?|would you change)|how (?:can i|do i) (?:improve|progress))\b/i.test(text);
 if(!only&&!other&&!next)return false;
 if(only&&context.hasOther){say(s,'Your log shows counted sets for at least one of those groups on another day in that seven-day window. If that entry is wrong, correct it on the dashboard before drawing a conclusion. I haven’t changed it.');}
 else if(only){say(s,`${context.goal==='gain'?'If that was all your work for those muscles that week, it’s a low recorded amount for a muscle-building goal.':'If that was all your work for those muscles that week, it was a small amount, but your goal matters.'} For your next comparable session, record reps and how challenging the sets felt. Compare a few weeks before deciding to add volume; don’t try to make up for one short day.`);}
 else if(other){say(s,'That other session matters. For a more useful comparison, log it under its actual date and include whatever sets you remember. I’ll compare the recorded totals when you review again. I haven’t added anything.');}
 else{say(s,'Start by comparing like with like: record sets, reps and effort for the same exercises across sessions. If you’re recovering well but progress has stalled across several weeks, consider a small change at a time rather than adding a lot of work at once.');}
 s.reviewFollowup=null;return true;
}
// Reuse the same saved-workout analysis in the showcase-style workspace. No model or raw log export.
function reviewRequested(s,text){
 const date=wakeDate(text),hasDate=/\b(?:today|yesterday|last night|\d{4}-\d{2}-\d{2})\b/i.test(text);
 if(hasDate&&!date){s.reviewFollowup=null;say(s,'Which single date should I review? I haven’t changed any workouts.');return;}
 if(date&&!validWakeDate(date)){s.reviewFollowup=null;say(s,'That isn’t a valid calendar date. Use YYYY-MM-DD or say today or yesterday.');return;}
 if(!date&&/\b(?:last (?:week|month|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|this week|past week)\b/i.test(text)){s.reviewFollowup=null;say(s,'I review one saved workout at a time. Give the exact date or choose it in Fitness tools.');return;}
 const thisWorkout=/\bthis (?:workout|session)\b/i.test(text);
 reviewWorkout(s,date||(thisWorkout?s.lastWorkout:undefined),Boolean(date));
}
export function reviewSavedWorkoutForWorkspace(text=''){const s={messages:[],draft:null};reviewRequested(s,text);return {text:s.messages[0]?.text,followup:s.reviewFollowup};}
export function followSavedWorkoutForWorkspace(followup,text){const s={messages:[],draft:null,reviewFollowup:followup};return followWorkoutReview(s,text)?s.messages[0]?.text:null;}

const unsupportedDays=/\b(?:(?:this|last|past|previous) (?:week|month|year)|\d+ days? ago|(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:last|past) \d+ days?|(?:since|between) (?=today|yesterday|\d{4}-))\b/i;
function recordDateIssue(text,explicit,date){if(explicit&&!date||unsupportedDays.test(text))return 'one';if(date&&!validWakeDate(date))return 'invalid';return null;}
function localRecordReply(s,bot,text){
 const q=text.toLowerCase(), explicitDay=/\b(?:today|yesterday|last night|\d{4}-\d{2}-\d{2})\b/.test(q), date=wakeDate(text), day=date||localDay();
 if(bot==='nutrition'&&questionShape(text)&&/\b(?:logged|did i log|my (?:food|nutrition|meal|calories|protein|totals?)|did i eat)\b/.test(q)&&/\b(?:calories|kcal|protein|carbs?|fat|totals?|meals?)\b/.test(q)){
  const issue=recordDateIssue(text,explicitDay,date);if(issue){say(s,issue==='invalid'?'That isn’t a valid calendar date. Use YYYY-MM-DD, today or yesterday.':'Which one date should I check? I won’t mix meals from different days.');return true;}
  const n=nutritionDayForFitness(day);say(s,n?`For ${formatDay(day)}, you logged ${n.mealCount} ${n.mealCount===1?'meal':'meals'}: about ${Math.round(n.kcal)} kcal and ${Math.round(n.protein*10)/10} g protein (${Math.round(n.carbs*10)/10} g carbs, ${Math.round(n.fat*10)/10} g fat). This counts saved meals only, not drafts or unlogged food.`:`No meals are logged for ${formatDay(day)}. A draft won’t count until you save it.`);return true;
 }
 if(bot==='skincare'){
  const periods=[[/\b(?:morning|a\.?m\.?)\b/,'am'],[/\b(?:evening|night|p\.?m\.?)\b/,'pm']].filter(([pattern])=>pattern.test(q)).map(([,key])=>key);
  if(/\b(?:add|remove|replace|change|update|edit|clear|delete)\b.{0,90}\b(?:routine|cleanser|serum|cream|moisturizer|sunscreen)\b/.test(q)){
   say(s,'Use Edit routine in Skincare tools to review the exact morning and evening steps before saving a change. I haven’t edited anything.',{openTool:'skincare'});return true;
  }
  if(/\bmy\b.*\broutine\b/.test(q)||(s.routineContext&&periods.length&&/^(?:and|what about|how about|show|now)\b/.test(q))){
   s.routineContext=true;const parts=(periods.length?periods:['am','pm']).map(p=>{const steps=skincareChatRoutine(p);return `${p==='am'?'Morning':'Evening'}: ${steps?.length?steps.join(' → '):'no steps saved'}.`;});say(s,`${parts.join('\n')}\nThis is your saved plan, not a record of what you applied.`,{openTool:'skincare'});return true;
  }
 }
 if(bot==='sleep'){
  if(/\b(?:night shifts?|shift work|overnight shifts?)\b/i.test(text)&&questionShape(text)){say(s,'If your work hours move around, start with a realistic sleep window for the shifts you actually work. A cool, dark, quiet room can help when you’re trying to sleep during daylight. The Sleep check-in records time in bed, not a diagnosis or sleep score.',{evidence:'schedule',openTool:'sleep'});return true;}
  if(questionShape(text)&&/\b(?:sleep|slept|bed|bedtime|wake|woke|waking|check-in)\b/.test(q)&&(/\b(?:did i|was i|have i)\b/.test(q)||/\bmy (?:sleep (?:plan|log|schedule|targets?)|bedtime (?:plan|targets?)|wake (?:time|target)|(?:(?:last|latest|most recent) )?(?:sleep )?check-in)\b/.test(q))&&!/\b(?:log|record|save)\s+(?:my |this )?(?:sleep|check-in)\b/.test(q)){
   if(/\b(?:plan|target|schedule)\b/.test(q)){const p=sleepChatPlan();say(s,p?`Your saved targets are ${p.bed} to ${p.wake}. Those are planned times, not a sleep log.`:'There’s no bedtime plan saved. You can set one in Sleep tools.',{openTool:'sleep'});return true;}
   const issue=recordDateIssue(text,explicitDay,date);if(issue){say(s,issue==='invalid'?'That isn’t a valid wake date. Use YYYY-MM-DD, today or yesterday.':'Which one wake date should I check?');return true;}
   const chosen=!date&&/\b(?:latest|last|most recent)\b/.test(q)?latestSleepChatDate():day;
   const x=chosen?sleepChatCheckin(chosen):null;say(s,x?`On ${formatDay(chosen)}, you recorded ${durationText(x.minutes)} in bed (${x.bed}${x.night==='previous'?' the previous day':''} → ${x.wake}). That’s time in bed, not measured sleep.`:chosen?`No sleep check-in is saved for ${formatDay(chosen)}. I can’t estimate what isn’t recorded.`:'No sleep check-ins are saved yet.',{openTool:'sleep'});return true;
  }
  if(s.phase!=='sleep-review'&&(!questionShape(text)&&(s.phase==='sleep-times'||/^(?:i (?:slept|went to bed|got into bed)|log (?:my )?sleep)\b/i.test(text))||/^(?:(?:can|could) you|please) log (?:my )?sleep\b/i.test(text))){
   if(!s.draft||s.draft.kind!=='sleep')s.draft={kind:'sleep'};const d=s.draft;s.phase='sleep-times';
   const parsed=readSleepTimes(text.replace(/^(?:(?:(?:can|could) you|please) )?log (?:my )?sleep\b\s*/i,''));
   if(parsed){d.bed=parsed.bed;d.wake=parsed.wake;if(parsed.bedDate){d.bedDate=parsed.bedDate;d.date=parsed.date;}else if(parsed.date){d.date=parsed.date;}if(parsed.ambiguousDate){d.date=null;}}
   else if(/^(?:i woke up |wake date:? |woke up )?(?:today|yesterday|last night|\d{4}-\d{2}-\d{2})[.!]?$/i.test(text.trim()))d.date=wakeDate(text);
   else if(/\d/.test(text)){d.bed=null;d.wake=null;}
   if(!d.bed||!d.wake){say(s,'What time did you go to bed and get up? Use AM or PM for both, or 24-hour times, like “11 pm to 7 am”. Nothing is saved yet.');return true;}
   if(!d.date){say(s,'What date did you wake up? Say today, yesterday, or enter the date as YYYY-MM-DD.');return true;}
   const row=sleepPeriod(d.date,d.bed,d.wake,new Date(),d.bedDate);if(!row){say(s,'Those times don’t make a valid past check-in. Check the wake date and both times. Nothing is saved.');return true;}
   const existing=sleepChatCheckin(d.date);Object.assign(d,row,{existing,rested:existing?.rested??''});s.phase='sleep-review';say(s,`That’s ${durationText(d.minutes)} in bed, not measured sleep. Check the date and times before saving.`);return true;
  }
  if(s.phase==='sleep-review'&&!questionShape(text)){say(s,'Use Edit times to correct this draft, Save to confirm, or Discard draft. I haven’t changed the sleep log.');return true;}
 }
 return false;
}
function answer(s,bot,text){
 const sleepConcern=sleepLossIntent(text)||continueSleepLoss(s.sleepConcern,text);
 if(sleepConcern){s.sleepConcern=sleepConcern;say(s,sleepLossReply(sleepConcern));return;}
 s.sleepConcern=null;
 if(bot==='sleep'&&sleepGreeting(text)){say(s,s.draft?'Hey! Your sleep draft is still here. What would you like to do?':'Hey! What’s going on with your sleep?');return;}
 if(/^(?:hi+|hey+|hello|good (?:morning|afternoon|evening))[!. ]*$/i.test(text)){say(s,s.draft?'Hey! Your draft is still here. You can answer the last logging question when you’re ready.':`Hey! ${intros[bot]}`);return;}
 if(/^(?:cancel(?: draft)?|discard(?: draft)?)$/i.test(text)&&s.draft){resetDraft(s);say(s,'Draft discarded. Nothing was logged.');return;}
 if(acuteSafety.test(text)&&!/^(?:what (?:is|are|does)|define|explain)\b/i.test(text)&&!/\b(?:no|without|not having) (?:any )?(?:trouble breathing|chest pain|difficulty breathing)\b/i.test(text)){say(s,'Those symptoms can be urgent. Seek emergency medical help now. I haven’t added anything to your log.');return;}
 if(bot==='skincare'&&/\b(?:my (?:face|skin)|serum|cream|product)\b/i.test(text)&&/\b(?:burn(?:ing|s|ed)?|sting(?:ing|s)?|rash|reaction|hives)\b/i.test(text)){say(s,'That could be a reaction. Don’t reapply the product while your skin is reacting. I can’t diagnose the cause; contact a qualified clinician if symptoms persist or worsen. For trouble breathing or swelling of the lips or tongue, seek emergency help now. I haven’t changed your routine.');return;}
 if(bot==='skincare'&&/\b(?:pregnan\w*|breastfeed\w*|nursing)\b/i.test(text)&&/\b(?:retinol|retin(?:oid|al)\w*|tretinoin|isotretinoin|acne (?:product|treatment)|serum|medicat\w*)\b/i.test(text)){say(s,'Pregnancy and breastfeeding can change which topical products are appropriate. I can’t clear this product for you. Ask your prenatal clinician or dermatologist and show them the exact active ingredient and strength. I haven’t changed your routine.');return;}
 if(normalSafety.test(text)){say(s,'I can’t assess a symptom, injury or reaction in this chat. For personal medical concerns, contact a qualified clinician; if symptoms may be severe or urgent, seek urgent help. I haven’t added this to a log.');return;}
 if(localRecordReply(s,bot,text))return;
 if(bot==='nutrition'&&/^(?:how much|how many grams of|what amount of) protein (?:do|should|would) i\b/i.test(text)){say(s,'Your protein target depends on factors like body size, activity and health. I can’t give a personal target from this message. Nutrition tools can show an optional starting estimate if you choose to enter those details; a dietitian can help if you have a medical or sports-specific goal.',{openTool:'nutrition'});return;}
 if(bot==='nutrition'){const ref=queryFoodReference(text);if(ref){say(s,ref.text,{fdcReference:ref.id});return;}}
 if(groq&&bot==='fitness'&&/\b(?:review|use|check|summari[sz]e)\b.{0,40}\b(?:saved|synced|fitness) memory\b/i.test(text)){s.rag={mode:'review',depth:'brief',topics:['volume']};return;}
 if(bot==='fitness'&&s.draft&&!/\b(?:saved|last|previous|yesterday|\d{4}-\d{2}-\d{2})\b/i.test(text)&&(reviewQuestion.test(text)||/\b(?:recommend(?:ation|ations)?|suggest|next step|check (?:my|this) (?:draft|workout)|what should i do next)\b/i.test(text))){const d=s.draft;say(s,s.phase==='fitness-mismatch'||s.phase==='fitness-add-focus'?'Let’s clear up the exercise mismatch first so I don’t recommend something based on the wrong workout. Nothing has been saved.':d.worked===false?'This is an unsaved rest-day check-in. You can discard it or confirm it for the selected date.':`Based on this draft only: ${workoutNextStep(d.items??[])} I haven’t saved or changed it.`);return;}
 if(bot==='overall'&&/\b(?:what can you see|can you see my|summar(?:y|ies)|today’s check-in|today's check-in)\b/i.test(text)){
  const dates=/\b(?:today|yesterday|last night|\d{4}-\d{2}-\d{2})\b/.test(text.toLowerCase()),day=wakeDate(text),issue=recordDateIssue(text,dates,day);if(issue){say(s,issue==='invalid'?'That isn’t a valid calendar date.':'Which one date should I summarize? Give a date or say today or yesterday.');return;}
  const shared=overallChatSummary(day??localDay());say(s,shared.length?`${day&&day!==localDay()?`Shared summaries for ${formatDay(day)}`:'Today’s shared summaries'}:\n${shared.map(x=>`${x.label}: ${x.text}`).join('\n')}\n\nThese are on-device summaries, not a complete picture of your day. Open a specialist to follow up.`:'No specialist summaries are shared with Overall. In Overall tools, use Manage summaries to choose what to share. This won’t share raw logs or send them to a model.',{links:shared.map(x=>x.key),openTool:'overall'});return;
 }
 if(['fitness','nutrition'].includes(bot)&&!questionShape(text)&&/\btoday\b/i.test(text)&&!actualDate.test(text)&&((s.draft?.date??(bot==='fitness'?fitnessChatContext().day:nutritionChatContext().day))!==localDay())){say(s,'You said today, but the selected log date is different. I won’t put this on the wrong date. '+(s.draft?'Use Change date on the draft, or discard it if you want to start over.':'Choose Today in the tools, then resend the entry.'),{openTool:bot});return;}
 if(groq&&/^(?:why|tell me more|more detail|explain that|what does (?:that|it) mean)[?! .]*$/i.test(text)){const prior=s.messages.at(-2);if(prior?.plan&&prior.plan.mode!=='review'){s.rag={...prior.plan,depth:'detail'};return;}}
 if(bot==='fitness'&&reviewQuestion.test(text)){reviewRequested(s,text);return;}
 if(bot==='fitness'&&followWorkoutReview(s,text))return;
 if(bot==='fitness'&&!s.draft&&/\b(?:what should i do next|next step|any recommendation)\b/i.test(text)){reviewWorkout(s,s.lastWorkout);return;}
 if(bot==='fitness')s.reviewFollowup=null;
 if(bot==='nutrition'&&foodMeasurePhases.includes(s.phase)&&confusedFood.test(text)){repeatFoodPrompt(s);return;}
 if(questionShape(text)&&replyToQuestion(s,bot,text))return;
 if(actualDate.test(text)&&['fitness','nutrition'].includes(bot)){say(s,`The draft uses the date selected on your dashboard${s.draft?' when you started it':''}. ${s.draft?'If this is for another date, discard this draft first. ':''}Choose the intended date on the dashboard, then send the entry without the date. Nothing has been logged.`);return;}
 if(s.draft&&/^(?:what|how|why|can|could|should|when|where|which)\b/i.test(text)){say(s,'I don’t have a reliable answer to that question here. Your draft is unchanged; answer the last logging question or use its buttons to continue.');return;}
 if(bot==='fitness'&&handleFitness(s,text))return;
 if(bot==='nutrition'&&handleNutrition(s,text))return;
 if((!['fitness','nutrition'].includes(bot)||questionShape(text))&&replyToQuestion(s,bot,text))return;
 if(bot==='overall'&&/(?:fitness|training|workout|meal|nutrition|sleep|skincare|skin)/i.test(text)){
  const matches=[['fitness',/fitness|training|workout|gym/i],['nutrition',/meal|nutrition|food/i],['sleep',/sleep|rest|bedtime/i],['skincare',/skincare|skin|routine/i]].filter(([,p])=>p.test(text)).map(([k])=>k);say(s,'These are the specialists that look relevant. I don’t have permission to read your underlying records or run a cross-bot plan yet.',{links:matches});return;
 }
 if(!conversationAvailable&&intentAvailable&&canInterpret(text))s.intentOffer={text};
 say(s,`I don’t have enough reviewed evidence to answer that. ${bot==='fitness'?'To log what you did, try “I did bench press 3x8” or name the muscle groups. I can also explain sets, reps, and general activity guidance.':bot==='nutrition'?'To log a meal, try “I ate 100 g banana and 2 rotis”. I can also explain food labels and portions.':'Try the suggested question below, or use the tools on the dashboard.'}`);
}
function controls(s,bot){const d=s.draft;if(bot==='fitness'){
 if(s.phase==='idle'&&s.reviewFollowup)return btn('Only this session','review-only')+btn('There was another session','review-other')+btn('What should I do next?','review-next')+btn('Log another workout','fit-yes');
 if(s.phase==='idle'&&!fitnessChatContext().ready)return '<button type="button" class="chat-action primary" data-fitness-setup>Open Fitness setup</button>';
 if(s.phase==='idle')return btn('Yes, I trained','fit-yes','primary')+btn('No, rest day','fit-no')+(fitnessChatReview(s.lastWorkout)?btn('Review this workout','review-fitness'):'');
 if(s.phase==='focus')return Object.keys(presets).map((k,i)=>btn(k,'preset-'+i)).join('')+btn('I’ll type my own','type');
 if(s.phase==='confirm-focus')return btn('Use my wording','use-focus','primary')+btn('Type a different focus','edit-focus');
 if(s.phase==='set-scope')return btn('Sets each','reply-each','primary')+btn('Shared sets','reply-shared')+btn('Leave sets blank','fit-skip');
 if(s.phase==='effort-scope')return btn('All exercises','reply-all','primary')+(d.items.some(x=>x.finisher)?btn('Finisher only','reply-finisher'):'')+btn('Leave effort blank','fit-skip');
 if(s.phase==='fitness-group-label')return btn('Use usual group','reply-usual')+btn('Keep my label','reply-my-label');
 if(s.phase==='fitness-mismatch')return (workoutMismatch(d)?.missing.length?btn('Use listed exercises only','mismatch-only')+btn('I did both — add exercises','mismatch-both'):btn('I did all of these','mismatch-only'))+btn('Correct exercise list','mismatch-edit');
 if(s.phase==='fix-clause')return btn('Skip this detail','fit-skip');
 if(s.phase==='assign')return d.groups.map((k,i)=>btn(k,'group-'+i)).join('')+btn('Leave group blank','fit-skip');
 if(s.phase==='details'||s.phase==='exercises')return btn(s.phase==='details'?'Skip details':'Skip exercises','fit-skip');
  }if(bot==='nutrition'){
  if(s.phase==='food-conflict')return btn('Keep this food','food-conflict-keep')+btn('Leave this food out','food-conflict-omit');
  const end=btn('Skip item','food-skip');
  if(s.phase==='biryani-kind')return ['Chicken','Vegetable','Mutton','Egg','Paneer','Other','Label'].map(k=>btn(k,'food-type-'+k.toLowerCase())).join('')+end;
  if(s.phase==='soy-state')return btn('Dry weight','reply-dry','primary')+btn('Cooked weight','reply-cooked')+end;
  if(['grams','soy-dry','food-label'].includes(s.phase))return end;
  if(s.phase==='food-edit-item')return btn('Keep original item','food-skip');
 }return '';
}
const localDay=()=>{const now=new Date();return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;};
const dateEditor=d=>`<details class="chat-date-edit"><summary>Change date</summary><label>Log date <input type="date" name="draft-date" required value="${safe(d.date)}" max="${localDay()}"></label></details>`;
function draftCard(s){const d=s.draft;if(!d)return '';
 if(s.phase==='fitness-review')return `<article class="chat-review" aria-label="Workout draft"><small>${formatDay(d.date)} · NOT SAVED</small>${dateEditor(d)}<h3>${safe(d.worked?d.label||d.groups.join(' + '):'Rest day')}</h3>${d.items.length?`<ul>${d.items.map(x=>`<li><div><strong>${safe(x.name)}</strong><span>${safe(x.group==='Unassigned'?'Group not entered':x.group)}${x.finisher?' · Finisher':''}${x.toFailure?' · To failure':''}</span></div><small>${safe(detailsOf(x))}</small></li>`).join('')}</ul>`:d.worked?'<p>No exercise details entered.</p>':''}${d.notes?.length?`<p>${safe(d.notes.join(' '))}</p>`:''}${d.worked?`<aside class="chat-next"><strong>Next step from this draft</strong><p>${safe(workoutNextStep(d.items))}</p></aside>`:''}${fitnessChatHasLog(d.date)?'<p>Saving will replace the existing Fitness check-in for this date.</p>':''}<div class="chat-actions">${btn(d.worked?'Save workout':'Save rest day','save-fitness','primary')}${d.worked?btn('Edit exercises','edit-fitness'):''}${btn('Discard draft','discard')}</div></article>`;
 if(s.phase==='sleep-review')return `<article class="chat-review" aria-label="Sleep check-in draft"><small>${formatDay(d.date)} · WAKE DATE · NOT SAVED</small><h3>${durationText(d.minutes)} in bed</h3><p>${safe(d.bed)}${d.night==='previous'?' the previous day':''} → ${safe(d.wake)}</p>${d.existing?'<p>There is already a check-in for this wake date. Replacing it will update the times and keep any restfulness note you already entered.</p>':''}<div class="chat-actions">${btn(d.existing?'Replace sleep check-in':'Save sleep check-in','save-sleep','primary')}${btn('Edit times','edit-sleep')}${btn('Discard draft','discard')}</div></article>`;
 if(s.phase==='food-review'){const v=nutritionChatReview(d.items);return `<article class="chat-review" aria-label="Meal draft"><small>${formatDay(d.date)} · ESTIMATE · NOT SAVED</small>${dateEditor(d)}<h3>Review your food entry</h3>${d.items.length&&!nutritionChatContext().ready?'<p>You can log this without setting up nutrition targets.</p>':''}${d.items.length?`<p>${v.kcal} kcal · ${v.protein} g protein · ${v.carbs} g carbs · ${v.fat} g fat</p>`:'<p>No foods matched yet. Nothing can be saved until you resolve at least one item.</p>'}<ul>${d.queue.map((f,i)=>{const x=f.resolved;return `<li><div><strong>${safe(x?.name||foodGiven(f))}</strong>${x?`<span>${x.fdc?`<a href="https://fdc.nal.usda.gov/food-details/${x.fdc}/nutrients" target="_blank" rel="noopener noreferrer">USDA ${x.fdc}</a>`:'Label / recipe values'}</span>`:'<span>Not included</span>'}${d.editMenu?btn(x?'Edit this item':'Resolve this item','food-row-'+i):''}</div>${x?`<small>${safe(x.grams)} ${x.unit==='serving'?'servings':'g'}</small>`:''}</li>`;}).join('')}</ul>${d.unmatched.length?`<p><strong>Not included:</strong> ${safe(d.unmatched.join(', '))}</p>`:''}<div class="chat-actions">${d.items.length?btn(d.unmatched.length?'Log matched foods only':'Log meal','save-food','primary'):''}${btn(d.editMenu?'Done editing':'Edit food','edit-food')}${btn('Discard draft','discard')}</div></article>`;}

 return '';
}
export const directMarkup=b=>`<section class="conversation kai-chat" id="bot-conversation" aria-label="${safe(b.name)} conversation"><div class="chat-top"><div><p>DIRECT CHAT</p><h2 tabindex="-1">${safe(b.name)}</h2></div><div class="chat-heading-actions"><span class="chat-pill">${icon('lock',13)} ${conversationAvailable?'Groq conversation':groq?'Grounded answers':'Local chat'}</span>${privateAI?btn(ownerAI?'NVIDIA sample test':'Private AI test','open-ai-test'):''}</div></div>${conversationAvailable?`<p class="chat-origin">${contextCopy} Choose Local records to log entries on this device.</p>`:''}<div class="chat-messages" role="log" aria-label="Chat messages" aria-live="polite"></div><div class="chat-draft"></div><div class="chat-controls"></div>${groq&&b.id==='fitness'?`<details class="chat-setup"><summary>Private fitness memory</summary><p>Save a goal and optionally a seven-day summary to your account. Only the aggregate and goal go to Groq when you ask it to review this memory. Raw logs, photos and chat stay on this device.</p><form data-fitness-memory><label for="kai-memory-goal">Goal</label> <select id="kai-memory-goal" name="goal">${Object.entries(fitnessGoals).map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select> <label><input type="checkbox" name="summary"> Include the latest saved workout’s seven-day totals</label><div class="chat-actions"><button type="submit" class="chat-action">Save fitness memory</button>${btn('View saved memory','memory-view')}${btn('Review saved memory with Groq','memory-review')}${btn('Delete saved memory','memory-delete')}</div></form><p data-memory-status aria-live="polite"></p></details>`:''}<details class="chat-setup" data-ai-setup hidden><summary>Private AI test access</summary><p>Private evaluation only. The service receives only the ID of the built-in fictional example or public source you choose, not your typed messages, logs, or photos. ${ownerAI?'':'Use a separate tester code, never a provider key.'}</p>${ownerAI?'':`<form data-chat-code><label>Tester code <input name="code" type="password" autocomplete="off" minlength="32" maxlength="128" required></label><button type="submit" class="chat-action">Enable for this tab</button>${btn('Forget code','forget-code')}</form>`}<p data-chat-notice aria-live="polite"></p><div class="chat-actions">${btn(`Try: ${chatFixtures[b.id].title}`,'run-fixture','primary')}</div></details></section>`;
export const composeMarkup=b=>`<form class="compose-area chat-compose" data-chat-compose autocomplete="off"><div class="composer"><label class="sr" for="chat-message">Message ${safe(b.name)}</label><textarea name="message" id="chat-message" rows="1" placeholder="Message ${safe(b.name)}…" maxlength="900" required></textarea><button type="submit" class="chat-send" aria-label="Send message">${icon('send',18)}</button></div></form>`;
export function mountDirectChat(root,form,bot){if(!root||!form)return;const s=get(bot),input=form.elements.message,logs=root.querySelector('.chat-messages'),draft=root.querySelector('.chat-draft'),ctrl=root.querySelector('.chat-controls');
 function paint(){if(!root.isConnected)return;
  form.querySelector('.chat-send').disabled=s.pending;
  logs.innerHTML=s.messages.map(m=>{const cards=m.chatSources??(m.plan?m.plan.topics.map(t=>evidence[t]):m.evidence?[evidence[m.evidence]]:m.source?[knowledge[m.source]]:[]);return `<article class="chat-msg ${m.role==='you'?'from-you':'from-bot'}">${m.role==='you'?'':`<img src="./assets/bots/${bot}-avatar.webp" alt="" width="28" height="28">`}<div><p class="sr">${m.role==='you'?'You':bot==='fitness'?'Fitness':bot==='sleep'?'Sleep & Recovery':bot[0].toUpperCase()+bot.slice(1)}</p><p class="chat-bubble">${safe(m.text)}</p>${cards.filter((k,i)=>k?.url&&cards.findIndex(c=>c?.url===k.url)===i).map(k=>`<a class="chat-source" href="${safe(k.url)}" target="_blank" rel="noopener noreferrer">${safe(k.title)} ${icon('arrow',12)}</a>`).join('')}${m.fdcReference?`<a class="chat-source" href="https://fdc.nal.usda.gov/food-details/${m.fdcReference}/nutrients" target="_blank" rel="noopener noreferrer">USDA FoodData Central · SR Legacy ${icon('arrow',12)}</a>`:''}${m.conversation?'<small class="chat-origin">Groq · Conversation</small>':''}${m.groq?`<small class="chat-origin">${provider==='ollama'?'Local model':'Groq'} · ${m.personalized?'reviewed evidence + your saved summary':'reviewed public evidence'}</small>`:''}${m.plan?.depth==='brief'&&m.plan.mode!=='review'?btn('More detail','rag-detail-'+s.messages.indexOf(m)):''}${privateAI&&m.source&&cards[0]?.url&&!m.ai?btn('AI explanation of this source','explain-'+m.source):''}${m.ai?`<small class="chat-origin">${m.fixture?'AI test · fictional example':'AI explanation · fixed public source'}</small>`:''}${m.saved?'<small class="chat-receipt">'+icon('check',12)+' Saved to your log</small>':''}${m.openTool?`<button type="button" class="chat-action" data-current-tools>Open ${m.openTool==='sleep'?'Sleep':m.openTool==='skincare'?'Skincare':m.openTool==='fitness'?'Fitness':m.openTool==='nutrition'?'Nutrition':'Overall'} tools</button>`:''}${m.links?.length?`<div class="chat-actions">${m.links.map(k=>`<button type="button" class="chat-action" data-bot="${k}">${safe(k[0].toUpperCase()+k.slice(1))} ${icon('arrow',13)}</button>`).join('')}</div>`:''}</div></article>`;}).join('')+(s.pending||s.groqPending?'<p class="chat-pending" role="status"><span class="chat-dots" aria-hidden="true">•••</span> Checking for an answer…</p>':'');
  draft.innerHTML=draftCard(s);ctrl.innerHTML=`<div class="chat-actions">${s.intentOffer&&!s.intentPending?btn('Ask Groq to interpret this','interpret'):s.intentPending?'<p role="status">Checking intent with Groq…</p>':''}${conversationAvailable?btn(`Board context: ${contextEnabled()?'on':'off'}`,'groq-context')+btn(s.localRecordsMode?'Back to Groq chat':'Local records','toggle-local-records'):''}${(!conversationAvailable||s.localRecordsMode||s.draft)?controls(s,bot):''}${s.phase==='idle'&&(!conversationAvailable||!s.localRecordsMode)?examples[bot].map((t,i)=>btn(t,'example-'+i)).join(''):s.draft&&!s.phase.endsWith('review')?btn('Discard draft','discard'):''}</div>`;
  root.querySelector('[data-chat-notice]').textContent=ownerAI?'Your owner sign-in authorizes this sample test.':testerCode?'Tester code set for this tab only.':'AI explanations are off unless you enable private testing.';
 }
 s.refresh=()=>{if(root.isConnected){paint();toLatest();}};
 function toLatest(){const scroll=root.closest('.workspace-tools')?root:root.closest('.thread-scroll');if(scroll)requestAnimationFrame(()=>{if(scroll.isConnected)scroll.scrollTop=scroll.scrollHeight;});}
 root.closest('.thread,.workspace-tools')?.addEventListener('kai:edit-saved-workout', e=>{
  if(bot!=='fitness')return;
  if(s.draft){say(s,'There is already an unsaved workout here. Finish or discard it before editing another date.');}
  else{const {date,workout}=e.detail;const items=workout.exercises.map(x=>({...x}));s.draft={date,worked:true,label:workout.customLabel,items,notes:[...(workout.notes||[])],groups:[...new Set(items.map(x=>x.group).filter(x=>x&&x!=='Unassigned'))]};s.phase='fitness-review';say(s,`Here’s a draft of your saved ${formatDay(date)} workout. Use Edit exercises to make changes. The current log will stay as it is unless you confirm a replacement.`);}
  paint();
 });
 async function askGroq(plan){
  if(!groq||s.pending)return;
  if(!isCurrent()){say(s,'The evidence notes need a source review before I can answer.');paint();toLatest();return;}
  const key=JSON.stringify(plan),cached=plan.mode!=='review'&&explanations.get(key);
  if(cached){say(s,cached,{plan,groq:true});paint();toLatest();return;}
  s.pending=true;paint();toLatest();
  try{
   const r=await authFetch('/api/knowledge',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(plan),signal:AbortSignal.timeout(45000)});
   const out=await r.json();
   if(!r.ok||typeof out.text!=='string'||!out.text.trim())throw new Error(typeof out.error==='string'?out.error:'Groq returned no answer.');
   if(plan.mode!=='review'){if(explanations.size>=48)explanations.delete(explanations.keys().next().value);explanations.set(key,out.text);}
   say(s,out.text,{plan,groq:true,personalized:out.personalized===true});
  }catch(e){
   const message=e.name==='TimeoutError'||e instanceof TypeError?'Groq is unavailable.':e.message;
   say(s,message);
   if(plan.mode!=='review'&&isCurrent())for(const id of plan.topics){const card=evidence[id];say(s,card.fact+' '+card.caveat,{evidence:id});}
  }finally{s.pending=false;s.refresh?.();}
 }
 function enter(text){if(!text||text.length>900||s.pending)return;s.intentOffer=null;s.intentPending=null;user(s,text);answer(s,bot,text);s.compose='';input.value='';const plan=s.rag;s.rag=null;if(plan&&!conversationAvailable)void askGroq(plan);else{paint();toLatest();}}
 root.closest('.workspace-tools')?.addEventListener('kai:review-saved-workout',e=>{if(bot!=='fitness')return;const {date}=e.detail;if(fitnessChatReview(date,true))s.lastWorkout=date;reviewWorkout(s,date,true);paint();toLatest();});
 const memForm=root.querySelector('[data-fitness-memory]'),memStatus=root.querySelector('[data-memory-status]');
 async function updateMemory(method,value){
  if(!memForm||memForm.dataset.busy)return;
  memForm.dataset.busy='yes';try{
   const r=await authFetch('/api/knowledge/memory',{method,headers:method==='PUT'?{'Content-Type':'application/json'}:{},body:value?JSON.stringify(value):undefined,signal:AbortSignal.timeout(36000)});
   const result=await r.json();if(!r.ok)throw new Error(result.error??'Memory unavailable.');
   const stored=method==='PUT'?value:result.memory;
   if(stored){memForm.elements.goal.value=stored.goal;memStatus.textContent=`${method==='PUT'?'Saved · ':''}Goal: ${fitnessGoals[stored.goal]}. ${stored.logged_through?`Seven days through ${stored.logged_through}: ${stored.recorded_sets} sets across ${stored.recorded_sessions} logged sessions${stored.incomplete?' (partial)':''}.`:'No workout totals saved.'}`;}
   else{memForm.reset();memStatus.textContent=method==='DELETE'?'Fitness memory deleted. Your local logs were not changed.':'No fitness memory saved.';}
  }catch(e){memStatus.textContent=e.name==='TimeoutError'||e instanceof TypeError?'Memory unavailable. Local logs were not changed.':e.message;}finally{delete memForm.dataset.busy;}
 }
 memForm?.addEventListener('submit',e=>{e.preventDefault();const wants=memForm.elements.summary.checked,review=wants?fitnessChatReview():null,value=fitnessSnapshot(review,memForm.elements.goal.value);if(wants&&!value.logged_through){memStatus.textContent='No eligible saved workout summary. Uncheck the option to save just your goal.';return;}void updateMemory('PUT',value);});
 s.resetCompose=()=>{if(root.isConnected)input.value='';};input.value=s.compose;input.addEventListener('input',()=>{s.compose=input.value;});input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit();}});
 async function submitText(text){
  if(!conversationAvailable||s.localRecordsMode||s.draft){enter(text);return;}
  if(!text||s.pending)return;
  // Safety takes precedence over an already pending model reply.
  const concern=sleepLossIntent(text)||continueSleepLoss(s.sleepConcern,text);
  if(concern||acuteSafety.test(text)||normalSafety.test(text)||/\b(?:suicid\w*|self[ -]?harm|hurt myself|feel unsafe)\b/i.test(text)){
   s.groqPending=null;s.groqHistory=[];s.intentOffer=null;
   if(!concern&&!acuteSafety.test(text)&&!normalSafety.test(text)){user(s,text);s.compose='';input.value='';say(s,'I’m sorry you’re dealing with this. If you might harm yourself or don’t feel safe, call emergency services or reach out to someone nearby right now. I haven’t sent this to Groq.');paint();toLatest();return;}
   enter(text);return;
  }
  if(!chatQuestionOK(text)){say(s,'This message wasn’t sent. Shorten it or remove sensitive details, or use Tools to work with your records locally.');paint();toLatest();return;}
  if(s.groqPending)return;
  const revision=contextRevision(),previous=s.groqContextRev===revision?(s.groqHistory??[]).slice(-4):[],history=chatContextOK(previous)?previous:[];
  if(!root.isConnected||s.groqPending)return;
  const context=getBoardContext(bot,text,history);
  const pending={};s.groqPending=pending;s.sleepConcern=null;s.intentOffer=null;user(s,text);s.compose='';input.value='';paint();toLatest();
  try{const out=await askConversation(bot,text,history,context);if(s.groqPending!==pending)return;
   s.groqContextRev=revision;s.groqHistory=[...history,{role:'user',text},{role:'assistant',text:out.answer}].slice(-4);
   say(s,out.answer,{chatSources:out.sources,conversation:true});
  }catch(e){if(s.groqPending===pending)say(s,intentFailure(e).replace('interpretation','conversation'));}
  finally{if(s.groqPending===pending){s.groqPending=null;s.refresh?.();}}
 }
 form.addEventListener('submit',e=>{e.preventDefault();void submitText(input.value.trim());});
 root.querySelector('[data-chat-code]')?.addEventListener('submit',e=>{e.preventDefault();const f=e.target,code=String(new FormData(f).get('code')||'');f.reset();if(!/^[\w-]{32,128}$/.test(code)||/^(?:nvapi-|cfat_|gsk_|sb_secret_|mstrl_|AIza)/.test(code)){root.querySelector('[data-chat-notice]').textContent='Use a separate tester code, not an API key.';return;}testerCode=code;paint();});
 root.addEventListener('change',e=>{if(e.target.name!=='draft-date'||!s.draft||!s.phase.endsWith('review'))return;if(!e.target.validity.valid){e.target.reportValidity();e.target.value=s.draft.date;return;}s.draft.date=e.target.value;paint();const entry=draft.querySelector('.chat-date-edit');if(entry){entry.open=true;entry.querySelector('input')?.focus({preventScroll:true});}});
 root.addEventListener('click',async e=>{if(e.target.closest('[data-fitness-setup],[data-current-tools]')){const workspace=root.closest('.workspace-tools');if(workspace)workspace.querySelector('[data-tool-switch=tools]').click();else root.closest('.thread')?.querySelector('[data-action=jump-chat]')?.click();return;}const a=e.target.closest('[data-chat]')?.dataset.chat;if(!a)return;
  if(a==='groq-context'){toggleBoardContext();paint();root.querySelector('[data-chat=groq-context]')?.focus();return;}
  if(a==='toggle-local-records'){if(s.draft&&s.localRecordsMode){input.focus();return;}s.localRecordsMode=!s.localRecordsMode;paint();input.focus();return;}
  if(a==='interpret'){
   const offer=s.intentOffer;if(!offer||s.intentPending||!await intentConsent(offer.text)||!root.isConnected||s.intentOffer!==offer)return;
   s.intentOffer=null;s.intentPending=offer;paint();toLatest();
   try{const result=await askIntent(bot,offer.text);if(s.intentPending===offer)say(s,intentReply(result));}
   catch(e){if(s.intentPending===offer)say(s,intentFailure(e));}
   finally{if(s.intentPending===offer){s.intentPending=null;s.refresh?.();}}return;
  }
  if(a.startsWith('rag-detail-')){const plan=s.messages[Number(a.slice(11))]?.plan;if(plan&&plan.mode!=='review')await askGroq({...plan,depth:'detail'});return;}
  if(a==='memory-view'){await updateMemory('GET');return;}
  if(a==='memory-delete'){if(memForm&&!memForm.dataset.busy&&window.confirm('Delete the synced fitness memory? Local logs will stay on this device.'))await updateMemory('DELETE');return;}
  if(a==='memory-review'){if(memForm&&!memForm.dataset.busy)await askGroq({mode:'review',depth:'brief',topics:['volume']});return;}
  if(a==='open-ai-test'){const setup=root.querySelector('[data-ai-setup]');setup.hidden=false;setup.open=true;setup.scrollIntoView({block:'nearest'});setup.querySelector(ownerAI||testerCode?'[data-chat=run-fixture]':'[name=code]').focus({preventScroll:true});return;}
  if(a==='type'){input.focus();return;}
  if(a==='forget-code'){testerCode='';paint();return;}
  if(a.startsWith('example-')){const example=examples[bot][Number(a.slice(8))];if(conversationAvailable){input.value=example;s.compose=example;void submitText(example);}else enter(example);return;}
  if(a==='review-fitness'){enter('Review this workout');return;}
  if(a==='review-only'||a==='review-other'||a==='review-next'){enter({'review-only':'Only this session','review-other':'There was another session','review-next':'What should I do next?'}[a]);return;}
  if(a==='mismatch-only'||a==='mismatch-both'){enter(a==='mismatch-only'?'Use listed exercises only':'I did both — add exercises');return;}
  if(a==='mismatch-edit'&&s.phase==='fitness-mismatch'){s.phase='exercises';say(s,'Type the corrected list. It will replace this unsaved list, not your saved workout.');paint();toLatest();input.focus();return;}
  if(a==='fit-yes'){enter('Yes, I trained');return;}
  if(a==='fit-no'){enter('No, rest day');return;}
  if(a.startsWith('preset-')){enter(Object.keys(presets)[Number(a.slice(7))]);return;}
  if(a.startsWith('group-')){enter(s.draft?.groups[Number(a.slice(6))]);return;}
  if(a.startsWith('reply-')){const replies={each:'Each',shared:'Shared',all:'All exercises',finisher:'Finisher only',dry:'Dry weight',cooked:'Cooked weight',usual:'Use usual group','my-label':'Keep my label'};enter(replies[a.slice(6)]);return;}
  if(a.startsWith('food-type-')){enter(a.slice(10));return;}
  if(a==='food-conflict-keep'||a==='food-conflict-omit'){enter(a.endsWith('keep')?'Keep this food':'Leave this food out');return;}
  if(a==='fit-skip'||a==='food-skip'){enter('Skip');return;}
  if(a==='edit-sleep'&&s.phase==='sleep-review'){s.phase='sleep-times';s.draft.bedDate=null;say(s,'Send the corrected bed and wake times with AM or PM, or use 24-hour time. The wake date stays the same unless you tell me a different one.');paint();toLatest();input.focus();return;}
  if(a==='save-sleep'&&s.phase==='sleep-review'){const d=s.draft;if(saveSleepFromChat(d)){resetDraft(s);say(s,`Sleep check-in saved for ${formatDay(d.date)}: ${durationText(d.minutes)} in bed. Next time, note how rested you felt in Sleep tools.`,{saved:true});}else{resetDraft(s);say(s,'The saved check-in changed while this draft was open. Nothing was replaced. Check Sleep tools before drafting another change.');}paint();toLatest();return;}
  if(a==='discard'&&s.draft){enter('Discard draft');return;}
  if(a==='use-focus'&&s.phase==='confirm-focus'){user(s,'Use my wording');acceptCustom(s);}
  else if(a==='edit-focus'&&s.draft){s.phase='focus';say(s,'Tell me what you trained in your own words.');}
  else if(a==='edit-fitness'&&s.phase==='fitness-review'){const items=s.draft.items;s.draft.preserveNotes=items.map(x=>({name:x.name.toLowerCase(),sets:x.sets}));s.draft.extraAsked=false;s.phase='exercises';s.compose=items.map(x=>{const d=detailsOf(x);return `${x.group&&x.group!=='Unassigned'?x.group+': ':''}${x.name}${d==='Details not entered'?'':' '+d.replace(/ × /g,'x').replace(/ · /g,' ')}${x.finisher?' as finisher':''}${x.toFailure?' [to failure]':''}`;}).join('\n');input.value=s.compose;say(s,'Edit the exercise list in the composer, then send it again. Nothing has been changed yet.');}
  else if(a==='edit-food'&&s.phase==='food-review'){s.draft.editMenu=!s.draft.editMenu;}
  else if(a.startsWith('food-row-')&&s.phase==='food-review'){const d=s.draft,i=Number(a.slice(9)),f=d.queue[i];if(!f)return;d.editMenu=false;d.pos=i;s.phase='food-edit-item';say(s,`What should replace “${foodGiven(f)}”? Enter just the corrected grams, or give the new portion and food name. The other foods stay in your draft.`);}
  else if(a==='save-fitness'&&s.phase==='fitness-review'){const d=s.draft;if(workoutMismatch(d)){groupPrompt(s);paint();toLatest();return;}if(fitnessChatHasLog(d.date)&&!confirm('Replace the Fitness check-in for this date?'))return;const res=saveFitnessChatDraft({...d,groups:d.groups.length?d.groups:[d.label]});if(res){if(d.worked)s.lastWorkout=d.date;resetDraft(s);if(d.worked&&root.closest('.workspace-tools'))reviewWorkout(s,d.date,true,true);else say(s,`${d.worked?'Workout':'Rest day'} saved for ${formatDay(d.date)}.`,{saved:true});}else say(s,'I couldn’t save that date. Nothing was changed.');}
  else if(a==='save-food'&&s.phase==='food-review'){const d=s.draft;if(saveNutritionChatDraft(d.date,d.items)){resetDraft(s);say(s,`Food entry saved for ${formatDay(d.date)}. Your totals now include this entry.${root.closest('.workspace-tools')?d.queue.some(x=>x.excluded&&!x.no)?'\n\nNext step: If you ate any of the unmatched foods, check their portions before logging them.':'\n\nNext step: For a meal you eat often, note the cooked weight of your usual portion so it’s easier to log consistently next time.':''}`,{saved:true});}else say(s,'I couldn’t save that entry. Nothing was logged.');}
  else if(a==='run-fixture'||a.startsWith('explain-')){
   const fixture=a==='run-fixture',id=fixture?bot:a.slice(8),k=knowledge[id];if(s.pending||(!fixture&&(!k||k.bot!==bot||!k.url)))return;
   const extra=fixture?{fixture:id,ai:true}:{source:id,ai:true};
   const prior=!fixture&&s.messages.find(m=>m.ai&&m.source===id);if(prior){say(s,prior.text,extra);paint();toLatest();return;}
   const setup=root.querySelector('[data-ai-setup]');if(!ownerAI&&!testerCode){setup.hidden=false;setup.open=true;setup.querySelector('[name=code]').focus();return;}
   const what=fixture?`the fictional “${chatFixtures[bot].title}” example`:'this fixed public source question';
   if(!confirm(`Send ${what} to the private AI service? No typed messages, logs, or photos will be sent.`))return;
   if(fixture)setup.open=false;
   s.pending=true;paint();toLatest();try{const res=await authFetch('./api/ai',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json',...(ownerAI?{}:{Authorization:`Bearer ${testerCode}`})},body:JSON.stringify({sample:(fixture?'chat-':'kb-')+id}),signal:AbortSignal.timeout(ownerAI?51000:22000)});const out=res.headers.get('Content-Type')?.includes('application/json')?await res.json():{};
    if(res.ok&&typeof out.text==='string'&&out.text.trim())say(s,out.text,extra);else say(s,res.status===401?'The tester code was rejected. Local chat still works.':res.status===429?'The private test limit was reached. Wait a few seconds or try again after the daily reset.':ownerAI&&typeof out.error==='string'?out.error+' Local chat still works.':'The private AI test isn’t available here. Local chat still works.');
   }catch{say(s,'The private AI test could not connect. Local chat still works.');}finally{s.pending=false;s.refresh?.();}return;
  }else return;
  paint();toLatest();if(a.startsWith('edit-')||e.detail===0)input.focus();
 });paint();return paint;
}
