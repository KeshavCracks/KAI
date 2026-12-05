import {queryFoodReference} from './food-reference-query.mjs?v=1';
import {fitnessGoals,fitnessSnapshot} from './fitness-memory.mjs?v=1';
import {authFetch} from './owner-session.mjs?v=1';
import {ragIntent,questionShape} from './rag-intent.mjs?v=3';
import {evidence,isCurrent} from './evidence.mjs?v=4';
import {chatFixtures} from './ai-chat-fixtures.mjs?v=1';
import {looksLikeMeal,parseMealNote,gramsAnswer,soyState,biryaniType,parseLabelValues} from './food-note.js?v=2';
import {icon} from './icons.js?v=2';
import {knowledgeFor,knowledge} from './chat-knowledge.mjs?v=1';
import {focusFromText,groupFromText,presets,parseExtraDetails,detailsOf,parseSpokenWorkout} from './training-text.js?v=3';
import {fitnessChatContext,fitnessChatHasLog,fitnessChatReview,saveFitnessChatDraft} from './fitness-dashboard.js?v=11';
import {nutritionChatContext,nutritionChatMatch,nutritionChatReview,saveNutritionChatDraft,nutritionChatReference} from './coach.js?v=10';
const safe=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const formatDay=x=>new Date(x+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
const intros={fitness:'What did you train? Say it in your own words, or use a shortcut.',nutrition:'What did you eat? List everything together. I’ll ask if I’m missing a detail.',skincare:'Ask me about your routine or how to check a product label. I don’t assess skin photos or reactions here.',sleep:'Ask me about your schedule, wind-down routine, or what the manual check-in measures.',overall:'Tell me what you’d like to work on, or ask how to share a specialist’s summary.'};
const examples={fitness:['How often do adults need strength training?'],nutrition:['Protein in 150 g cooked rajma?','Why do I need to weigh rotis?'],skincare:['How do I check the ingredient list?'],sleep:['How can I keep a consistent sleep schedule?'],overall:['What summaries can you see?']};
const sessions={};let testerCode='';
const provider=document.documentElement.dataset.kaiKnowledge;
const groq=provider==='groq'||provider==='ollama';
const providerLabel=provider==='ollama'?'Local model':'Groq';
const explanations=new Map();
const ownerAI=document.documentElement.dataset.kaiPrivateAi==='owner';
const privateAI=false;
const btn=(label,action,style='')=>`<button type="button" class="chat-action ${style}" data-chat="${action}">${safe(label)}</button>`;
const rest=/^(?:no|no[, ]+(?:i didn['’]t|rest day)|no workout|rest(?: day)?|i rested|i didn['’]t train|did not train)[.!]?$/i;
const yes=/^(?:yes|yes[, ]+i trained|i trained|worked out)[.!]?$/i;
const actualDate=/\b(?:yesterday|last (?:night|week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|tomorrow|\d{4}-\d{2}-\d{2})\b/i;
const normalSafety=/(?:\b(?:injur(?:y|ed)|chest pain|fainted|swelling|allergic reaction|difficulty breathing|shortness of breath|eating disorder|diagnos(?:e|is))\b)/i;
const skip=/^(?:skip|not sure|i don['’]t know|don['’]t know|idk|unknown|leave blank|pass)[.!]?$/i;
const allNone={sets:null,reps:null,load:null,duration:null};
const get=b=>sessions[b]??={messages:[{role:'bot',text:intros[b]}],draft:null,phase:'idle',pending:false,compose:''};
function add(s,role,text,extra={}){s.messages.push({role,text,...extra});if(s.messages.length>100)s.messages.splice(1,2);}
const say=(s,t,extra)=>add(s,'bot',t,extra);
const user=(s,t)=>add(s,'you',t);
function resetDraft(s){s.draft=null;s.phase='idle';}
const foodLabel=f=>f.label.replace(/^(?:dry|cooked|soaked)\s+/i,'');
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
 while(d.pos<d.queue.length){
  const f=d.queue[d.pos];
  if(f.no||f.excluded||f.resolved){d.pos++;continue;}
  const question=(phase,text)=>{s.phase=phase;say(s,text);};
  if(f.kind==='biryani'&&!f.type&&!f.labelRequest){question('biryani-kind',`What kind of biryani was it—chicken, vegetable, mutton, egg, paneer, or another kind? If you have a label instead, choose Label.`);return;}
  if(f.kind==='soy'&&f.grams&&!f.state){question('soy-state',`Was the ${f.grams} g of soya chunks weighed dry or after soaking/cooking? I won’t apply dry nutrition values to cooked weight.`);return;}
  if(f.kind==='soy'&&f.state==='cooked'&&!f.values){question('soy-dry',`Do you know the dry grams for the amount of soya chunks you ate? You can also enter a cooked-product label per 100 g, or say “skip” if you don’t know.`);return;}
  if(!f.grams){question('grams', f.kind==='biryani'?`What did ${f.qty&&f.unit?`the ${f.qty} ${f.unit}`:'the portion'} weigh in total, in cooked grams? A plate isn’t a fixed size. A package can also tell you the grams you ate. Say ‘skip’ if you don’t know.`:f.kind==='roti'?`What did ${f.qty?`the ${f.qty} rotis`:'the rotis'} weigh in total? Send the combined cooked weight in grams, or skip it.`:`About how many grams of ${foodLabel(f)} did you eat in total? You can skip this item.`);return;}
  const item=resolveFood(f);
  if(!item){question('food-label',`I don’t have a verified match for ${foodLabel(f)} with that preparation. If you have a matching label or recipe estimate, enter it like “per 100 g: 200 kcal, 10 g protein, 24 g carbs, 7 g fat”, or skip this item.`);return;}
  f.resolved=item;d.pos++;
 }
 d.items=d.queue.flatMap(f=>f.resolved?[f.resolved]:[]);d.unmatched=d.queue.filter(f=>f.excluded).map(f=>`${foodGiven(f)}${f.no?' (not eaten)':''}`);
 
 s.phase='food-review';const hasRef=d.items.some(x=>[171844,2707451,2706538].includes(x.fdc));
 say(s,!d.items.length?'I couldn’t match any foods. You can resolve an item from the draft when you have more details; nothing can be saved yet.':d.unmatched.length?'Review what I could match. The other items are clearly marked as not included and won’t be counted.':hasRef?'Review the source and portions before saving. A reference recipe or product can differ from yours.':'Here’s what I matched. Review the portions before logging.');
}
function defaultFood(s,text){const ctx=nutritionChatContext();if(!ctx.ready){say(s,'Finish Nutrition setup before logging food. You can still ask a general food-log question here.');return;}
 const queue=parseMealNote(text);if(!queue.length){say(s,'I don’t see a food you said you ate. Nothing was logged.');return;}
 if(queue.length>12){say(s,'That’s more than 12 items. Send the first part of the meal so I can keep the details straight.');return;}
 s.draft={date:ctx.day,description:text,queue,pos:0,items:[],unmatched:[]};
 if(queue.length>1)say(s,`I picked up ${queue.map(foodGiven).join(' and ')}. I’ll ask only about missing details.`);
 queueFood(s);
}
function handleNutrition(s,text){
 if(['grams','biryani-kind','soy-state','soy-dry','food-label'].includes(s.phase)){
  const d=s.draft,f=d.queue[d.pos];
  if(s.phase==='biryani-kind'&&/^label(?: or recipe)?$/i.test(text)){f.labelRequest=true;queueFood(s);return true;}
  const skipItem=/^(?:skip|leave out) (?:this |the )?(item|biryani|soya chunks|rotis?)[.!]?$/i.exec(text);
  if(skipItem&&skipItem[1]!=='item'&&!f.label.toLowerCase().includes(skipItem[1].toLowerCase())){say(s,`I’m asking about ${foodLabel(f)} right now. Answer this item first; you can adjust the other foods from the review.`);return true;}
  if(skip.test(text)||skipItem){f.excluded=true;d.pos++;queueFood(s);return true;}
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
   if(values)f.values=values;else if(g){f.grams=g;f.state='dry';}else{say(s,'Use the dry grams for your portion, a cooked label with all four values per 100 g, or skip. I won’t use a fixed soaking ratio.');return true;}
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
  if(/^\s*(?:edit|change|actually)\b/i.test(text)){say(s,'Choose Edit food, then pick just the item to change. The rest of the draft will stay as it is.');return true;}
  if(looksLikeMeal(text)){say(s,'There’s an unsaved meal below. Save it, or choose Edit food to replace it with a corrected meal.');return true;}
 }
 if(s.phase==='idle'&&!questionShape(text)&&looksLikeMeal(text)){defaultFood(s,text);return true;}return false;
}
function startFitness(s,worked){const ctx=fitnessChatContext();if(!ctx.ready){say(s,'Finish Fitness setup above first. Then I can review and log training for the selected day.');return false;}
 s.draft={date:ctx.day,worked,groups:[],items:[],label:'',extraAsked:false};s.phase=worked?'focus':'fitness-review';
 if(!worked)say(s,`Mark ${formatDay(ctx.day)} as a rest day? Nothing is saved until you confirm.`);
 return true;
}
function groupPrompt(s){const d=s.draft,x=d.items.find(i=>!i.group);if(x){s.phase='assign';say(s,`Which group should “${x.name}” go under? ${d.groups.length?`You mentioned ${d.groups.join(' and ')}. `:''}You can name another group, or leave the group blank.`);return;}
 const incomplete=d.items.find(i=>i.sets==null&&i.reps==null&&i.load==null&&i.duration==null&&!i.finisher&&!i.toFailure);
 if(incomplete&&!d.extraAsked){d.extraAsked=true;s.phase='details';s.draft.detailName=incomplete.name;say(s,`Do you want to add reps, sets, weight or duration for “${incomplete.name}”? You can write “3x12 at 10 kg” or “skip”. Any other missing details will stay blank unless you edit them.`);return;}
 s.phase='fitness-review';say(s,`Here’s your ${formatDay(d.date)} workout draft. Does this match what you did?`);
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
 Object.assign(s.draft,parsed);s.phase='exercises';
 if(mixed?.moves){say(s,`Got it: ${parsed.label}. I’ll keep the exercises you already gave me.`);exerciseFitness(s,mixed.moves);return;}
 say(s,`Got it: ${parsed.label}. What exercises did you do? Type their names as you know them. Add any sets, reps, load or duration you remember.`);
}
function resolveWorkout(s){const d=s.draft;
 if(d.unparsed?.length){s.phase='fix-clause';say(s,`I kept the exercises I could read. I wasn’t sure about “${d.unparsed[0]}”. Tell me just that exercise and any details, or skip that part.`);return;}
 if(d.scopes?.length){const scope=d.scopes[0];s.phase='set-scope';say(s,`For ${scope.indices.map(i=>d.items[i].name).join(' and ')}, did you mean ${scope.sets} sets each or ${scope.sets} sets shared across them?`);return;}
 if(d.effort){s.phase='effort-scope';const fin=d.items.filter(x=>x.finisher);say(s,`When you said “to failure,” was that ${fin.length?'just the finisher, ':''}all ${d.items.length} exercises, or specific exercises?`);return;}
 groupPrompt(s);
}
function exerciseFitness(s,text){const d=s.draft;
 const spoken=parseSpokenWorkout(text,d.groups);const items=spoken?.items;
 if(!items?.length){say(s,'I couldn’t tell which part named an exercise. You can write it normally, for example “2 sets of chest fly”, or send only the exercise name and leave details blank.');return;}
 if(d.preserveNotes&&(items.length!==d.preserveNotes.length||items.some((x,i)=>x.name.toLowerCase()!==d.preserveNotes[i].name||x.sets!==d.preserveNotes[i].sets))){if(d.notes?.length)say(s,'I left out the old shared-set note because you changed an exercise or its set count.');d.notes=[];}
 delete d.preserveNotes;
 Object.assign(d,{items,scopes:spoken.scopes,effort:spoken.effort,unparsed:spoken.unparsed});
 for(const x of items)if(x.group&&!d.groups.includes(x.group))d.groups.push(x.group);
 if(!d.label&&d.groups.length)d.label=d.groups.join(' + ');
 if(items.length>1||spoken.effort)say(s,`I picked up ${items.map(x=>x.name).join(', ')}.${items.some(x=>x.finisher)?` I marked ${items.filter(x=>x.finisher).map(x=>x.name).join(' and ')} as the finisher.`:''}${items.every(x=>x.toFailure)?' I noted that all were to failure.':''}`);
 resolveWorkout(s);
}
function handleFitness(s,text){const d=s.draft;
 if(s.phase==='idle'){
  if(rest.test(text)){startFitness(s,false);return true;}
  if(yes.test(text)){if(startFitness(s,true))say(s,'What did you train? Pick a shortcut or type your own combination, like “chest and bicep”.');return true;}
  if(!questionShape(text)&&(focusFromText(text)||mixedFocus(text)||/^(?:(?:i\s+)?(?:trained|worked|did|hit|completed)\s+|\d{1,2}\s*sets?\s+of\s+)/i.test(text))){if(startFitness(s,true)){if(!focusFromText(text)&&!mixedFocus(text)&&/\d\s*(?:sets?|[x×]|reps?)\b/i.test(text))exerciseFitness(s,text);else focusFitness(s,text);}return true;}
  return false;
 }
 if(s.phase==='focus'||s.phase==='confirm-focus'){if(s.phase==='confirm-focus'&&yes.test(text)){acceptCustom(s);return true;}if(skip.test(text)){say(s,'You can use a custom session name or discard this draft.');return true;}focusFitness(s,text);return true;}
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
 if(s.phase==='fitness-review'){say(s,'Check the dated draft below. Use Edit exercises to correct the list, or Save workout to confirm.');return true;}
 return false;
}
function acceptCustom(s){const d=s.draft;d.label=d.candidate;d.groups=[];s.phase='exercises';say(s,`I’ll keep “${d.label}” as the session name. What exercises did you do?`);}
function replyToQuestion(s,bot,text){
 if(isCurrent()){const plan=ragIntent(bot,text);if(plan){if(groq)s.rag=plan;else for(const id of plan.topics){const card=evidence[id];say(s,card.fact+' '+card.caveat,{evidence:id});}return true;}}
 const cards=knowledgeFor(bot,text);if(cards.length){for(const [id,k] of cards)say(s,k.fact,{source:id});return true;}
 if(bot==='fitness'&&/\b(?:what|does|mean|difference)\b/i.test(text)&&/\b(?:reps?|sets?|failure|finisher)\b/i.test(text)){say(s,'One rep is one repetition. A set is a group of reps done together. “To failure” and “finisher” are notes about how you trained; neither implies a specific count, and recording failure isn’t a recommendation to train that way.');return true;}
 if(bot==='nutrition'&&/\b(?:dry|cooked|soaked|biryani|plates?|grams?)\b/i.test(text)){say(s,'A plate or bowl isn’t a fixed portion. For a recipe estimate, use the cooked grams you ate. For dry soya chunks, use a dry-product label with the dry grams; for cooked weight, use a nutrition entry that matches the cooked food.');return true;}
 return false;
}
const reviewQuestion=/\b(?:review|assess|evaluate|rate)\b.{0,45}\b(?:workout|session|(?:training )?volume)\b|\b(?:is|was) (?:this|that|it|my (?:last )?workout|my (?:training )?volume) (?:any |really )?(?:good|enough|too (?:low|little|much))\b|\b(?:did i (?:train|do) enough|how was my (?:workout|session)|(?:too (?:low|little)|enough) (?:training )?volume)\b/i;
function reviewWorkout(s){
 s.reviewFollowup=null;
 const review=fitnessChatReview(s.lastWorkout);
 if(!review){say(s,'I don’t have a saved workout to review. Save the workout first; I won’t assess or change an unsaved draft.');return;}
 if(!review.items.length){say(s,`Your saved ${formatDay(review.date)} workout has no exercises listed. Add them and any sets you remember before judging the session’s volume.`);return;}
 const countable=x=>Number.isInteger(x.sets)&&x.sets>0&&x.sets<=100;
 const items=review.items.filter(countable),total=items.reduce((sum,x)=>sum+x.sets,0);
 const groups=new Map();
 for(const x of items){if(!x.group||/^(?:Unassigned|Other|Full body)$/i.test(x.group))continue;groups.set(x.group,(groups.get(x.group)||0)+x.sets);}
 const intro=items.length?`Your saved ${formatDay(review.date)} workout has ${total} recorded ${total===1?'set':'sets'}${groups.size?` (${[...groups].map(([name,n])=>`${name}: ${n}`).join(', ')})`:''}.`:`Your saved ${formatDay(review.date)} workout has exercises but no set counts, so I can’t judge its volume.`;
 const missing=items.length&&items.length!==review.items.length?' Some exercises have no set count, so that’s a partial total.':'';
 const other=review.otherDays.flat(), matches=groups.size?[...groups].map(([name])=>[name,other.filter(x=>x.group===name).filter(countable).reduce((sum,x)=>sum+x.sets,0)]).filter(([,n])=>n>0):[];
 const history=matches.length?` In the six days before that session, the same groups had these additional recorded sets: ${matches.map(([name,n])=>`${name}: ${n}`).join(', ')}.`:groups.size?' I don’t see additional counted sets for those groups in the six preceding days of your local log. That doesn’t mean you didn’t train them.':'';
 const modest=groups.size&&items.length===review.items.length&&items.every(x=>groups.has(x.group))&&[...groups.values()].every(n=>n<=2)&&!matches.length;
 const context=modest?` That’s a small amount of recorded work per listed group for one session, not automatically too little. ${review.goal==='gain'?'For building muscle, judge it in the context of the whole week.':'What’s enough depends on your goal, weekly training and effort.'}`:' A set count alone doesn’t tell me whether this was enough; your goal, weekly training and how hard the sets felt also matter.';
 const question=groups.size?'Did you train those muscles on another day that isn’t in your log?':'Was this a lighter day, or your main session for those muscles?';
 if(!s.draft&&groups.size)s.reviewFollowup={date:review.date,goal:review.goal,hasOther:matches.length>0};
 say(s,`${intro}${missing}${history}\n\n${context.trim()} ${question}`);
}
function followWorkoutReview(s,text){
 const context=s.reviewFollowup;
 if(!context||s.draft||fitnessChatReview(s.lastWorkout)?.date!==context.date)return false;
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
function answer(s,bot,text){
 if(/^(?:hi+|hey+|hello|good (?:morning|afternoon|evening))[!. ]*$/i.test(text)){say(s,s.draft?'Hey! Your draft is still here. You can answer the last logging question when you’re ready.':`Hey! ${intros[bot]}`);return;}
 if(/^(?:cancel(?: draft)?|discard(?: draft)?)$/i.test(text)&&s.draft){resetDraft(s);say(s,'Draft discarded. Nothing was logged.');return;}
 if(normalSafety.test(text)){say(s,'I can’t assess a symptom, injury or reaction in this chat. For personal medical concerns, contact a qualified clinician; if symptoms may be severe or urgent, seek urgent help. I haven’t added this to a log.');return;}
 if(bot==='nutrition'){const ref=queryFoodReference(text);if(ref){say(s,ref.text,{fdcReference:ref.id});return;}}
 if(bot==='fitness'&&reviewQuestion.test(text)){reviewWorkout(s);return;}
 if(bot==='fitness'&&followWorkoutReview(s,text))return;
 if(bot==='fitness')s.reviewFollowup=null;
 if(questionShape(text)&&replyToQuestion(s,bot,text))return;
 if(actualDate.test(text)&&['fitness','nutrition'].includes(bot)){say(s,`The draft uses the date selected on your dashboard${s.draft?' when you started it':''}. ${s.draft?'If this is for another date, discard this draft first. ':''}Choose the intended date on the dashboard, then send the entry without the date. Nothing has been logged.`);return;}
 if(s.draft&&/^(?:what|how|why|can|could|should|when|where|which)\b/i.test(text)){say(s,'I don’t have a reliable answer to that question here. Your draft is unchanged; answer the last logging question or use its buttons to continue.');return;}
 if(bot==='fitness'&&handleFitness(s,text))return;
 if(bot==='nutrition'&&handleNutrition(s,text))return;
 if((!['fitness','nutrition'].includes(bot)||questionShape(text))&&replyToQuestion(s,bot,text))return;
 if(bot==='overall'&&/(?:fitness|training|workout|meal|nutrition|sleep|skincare|skin)/i.test(text)){
  const matches=[['fitness',/fitness|training|workout|gym/i],['nutrition',/meal|nutrition|food/i],['sleep',/sleep|rest|bedtime/i],['skincare',/skincare|skin|routine/i]].filter(([,p])=>p.test(text)).map(([k])=>k);say(s,'These are the specialists that look relevant. I don’t have permission to read your underlying records or run a cross-bot plan yet.',{links:matches});return;
 }
 say(s,`I don’t have enough reviewed evidence to answer that. ${bot==='fitness'?'To log what you did, try “I did bench press 3x8” or name the muscle groups. I can also explain sets, reps, and general activity guidance.':bot==='nutrition'?'To log a meal, try “I ate 100 g banana and 2 rotis”. I can also explain food labels and portions.':'Try the suggested question below, or use the tools on the dashboard.'}`);
}
function controls(s,bot){const d=s.draft;if(bot==='fitness'){
 if(s.phase==='idle'&&s.reviewFollowup)return btn('Only this session','review-only')+btn('There was another session','review-other')+btn('What should I do next?','review-next');
 if(s.phase==='idle')return btn('Yes, I trained','fit-yes','primary')+btn('No, rest day','fit-no')+(fitnessChatReview(s.lastWorkout)?btn('Review this workout','review-fitness'):'');
 if(s.phase==='focus')return Object.keys(presets).map((k,i)=>btn(k,'preset-'+i)).join('')+btn('I’ll type my own','type');
 if(s.phase==='confirm-focus')return btn('Use my wording','use-focus','primary')+btn('Type a different focus','edit-focus');
 if(s.phase==='set-scope')return btn('Sets each','reply-each','primary')+btn('Shared sets','reply-shared')+btn('Leave sets blank','fit-skip');
 if(s.phase==='effort-scope')return btn('All exercises','reply-all','primary')+(d.items.some(x=>x.finisher)?btn('Finisher only','reply-finisher'):'')+btn('Leave effort blank','fit-skip');
 if(s.phase==='fix-clause')return btn('Skip this detail','fit-skip');
 if(s.phase==='assign')return d.groups.map((k,i)=>btn(k,'group-'+i)).join('')+btn('Leave group blank','fit-skip');
 if(s.phase==='details'||s.phase==='exercises')return btn(s.phase==='details'?'Skip details':'Skip exercises','fit-skip');
  }if(bot==='nutrition'){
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
 if(s.phase==='fitness-review')return `<article class="chat-review" aria-label="Workout draft"><small>${formatDay(d.date)} · NOT SAVED</small>${dateEditor(d)}<h3>${safe(d.worked?d.label||d.groups.join(' + '):'Rest day')}</h3>${d.items.length?`<ul>${d.items.map(x=>`<li><div><strong>${safe(x.name)}</strong><span>${safe(x.group==='Unassigned'?'Group not entered':x.group)}${x.finisher?' · Finisher':''}${x.toFailure?' · To failure':''}</span></div><small>${safe(detailsOf(x))}</small></li>`).join('')}</ul>`:d.worked?'<p>No exercise details entered.</p>':''}${d.notes?.length?`<p>${safe(d.notes.join(' '))}</p>`:''}${fitnessChatHasLog(d.date)?'<p>Saving will replace the existing Fitness check-in for this date.</p>':''}<div class="chat-actions">${btn(d.worked?'Save workout':'Save rest day','save-fitness','primary')}${d.worked?btn('Edit exercises','edit-fitness'):''}${btn('Discard draft','discard')}</div></article>`;
 if(s.phase==='food-review'){const v=nutritionChatReview(d.items);return `<article class="chat-review" aria-label="Meal draft"><small>${formatDay(d.date)} · ESTIMATE · NOT SAVED</small>${dateEditor(d)}<h3>Review your food entry</h3>${d.items.length?`<p>${v.kcal} kcal · ${v.protein} g protein · ${v.carbs} g carbs · ${v.fat} g fat</p>`:'<p>No foods matched yet. Nothing can be saved until you resolve at least one item.</p>'}<ul>${d.queue.map((f,i)=>{const x=f.resolved;return `<li><div><strong>${safe(x?.name||foodGiven(f))}</strong>${x?`<span>${x.fdc?`<a href="https://fdc.nal.usda.gov/food-details/${x.fdc}/nutrients" target="_blank" rel="noopener noreferrer">USDA ${x.fdc}</a>`:'Label / recipe values'}</span>`:'<span>Not included</span>'}${d.editMenu?btn(x?'Edit this item':'Resolve this item','food-row-'+i):''}</div>${x?`<small>${safe(x.grams)} ${x.unit==='serving'?'servings':'g'}</small>`:''}</li>`;}).join('')}</ul>${d.unmatched.length?`<p><strong>Not included:</strong> ${safe(d.unmatched.join(', '))}</p>`:''}<div class="chat-actions">${d.items.length?btn(d.unmatched.length?'Log matched foods only':'Log meal','save-food','primary'):''}${btn(d.editMenu?'Done editing':'Edit food','edit-food')}${btn('Discard draft','discard')}</div></article>`;}

 return '';
}
export const directMarkup=b=>`<section class="conversation kai-chat" id="bot-conversation" aria-label="${safe(b.name)} conversation"><div class="chat-top"><div><p>DIRECT CHAT</p><h2 tabindex="-1">${safe(b.name)}</h2></div><div class="chat-heading-actions"><span class="chat-pill">${icon('lock',13)} ${groq?'Grounded answers':'Local chat'}</span>${privateAI?btn(ownerAI?'NVIDIA sample test':'Private AI test','open-ai-test'):''}</div></div><div class="chat-messages" role="log" aria-label="Chat messages" aria-live="polite"></div><div class="chat-draft"></div><div class="chat-controls"></div>${false?`<details class="chat-setup"><summary>Private fitness memory</summary><p>Save a goal and optionally a seven-day summary to your account. Only the aggregate and goal go to Groq when you ask it to review this memory. Raw logs, photos and chat stay on this device.</p><form data-fitness-memory><label for="kai-memory-goal">Goal</label> <select id="kai-memory-goal" name="goal">${Object.entries(fitnessGoals).map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select> <label><input type="checkbox" name="summary"> Include the latest saved workout’s seven-day totals</label><div class="chat-actions"><button type="submit" class="chat-action">Save fitness memory</button>${btn('View saved memory','memory-view')}${btn('Review saved memory with Groq','memory-review')}${btn('Delete saved memory','memory-delete')}</div></form><p data-memory-status aria-live="polite"></p></details>`:''}<details class="chat-setup" data-ai-setup hidden><summary>Private AI test access</summary><p>Private evaluation only. The service receives only the ID of the built-in fictional example or public source you choose, not your typed messages, logs, or photos. ${ownerAI?'':'Use a separate tester code, never a provider key.'}</p>${ownerAI?'':`<form data-chat-code><label>Tester code <input name="code" type="password" autocomplete="off" minlength="32" maxlength="128" required></label><button type="submit" class="chat-action">Enable for this tab</button>${btn('Forget code','forget-code')}</form>`}<p data-chat-notice aria-live="polite"></p><div class="chat-actions">${btn(`Try: ${chatFixtures[b.id].title}`,'run-fixture','primary')}</div></details></section>`;
export const composeMarkup=b=>`<form class="compose-area chat-compose" data-chat-compose autocomplete="off"><div class="composer"><label class="sr" for="chat-message">Message ${safe(b.name)}</label><textarea name="message" id="chat-message" rows="1" placeholder="Message ${safe(b.name)}…" maxlength="900" required></textarea><button type="submit" class="chat-send" aria-label="Send message">${icon('send',18)}</button></div></form>`;
export function mountDirectChat(root,form,bot){if(!root||!form)return;const s=get(bot),input=form.elements.message,logs=root.querySelector('.chat-messages'),draft=root.querySelector('.chat-draft'),ctrl=root.querySelector('.chat-controls');
 function paint(){if(!root.isConnected)return;
  logs.innerHTML=s.messages.map(m=>{const cards=m.plan?m.plan.topics.map(t=>evidence[t]):m.evidence?[evidence[m.evidence]]:m.source?[knowledge[m.source]]:[];return `<article class="chat-msg ${m.role==='you'?'from-you':'from-bot'}">${m.role==='you'?'':`<img src="./assets/bots/${bot}-avatar.webp" alt="" width="28" height="28">`}<div><p class="sr">${m.role==='you'?'You':bot}</p><p class="chat-bubble">${safe(m.text)}</p>${cards.filter((k,i)=>k?.url&&cards.findIndex(c=>c?.url===k.url)===i).map(k=>`<a class="chat-source" href="${k.url}" target="_blank" rel="noopener noreferrer">${safe(k.title)} ${icon('arrow',12)}</a>`).join('')}${m.fdcReference?`<a class="chat-source" href="https://fdc.nal.usda.gov/food-details/${m.fdcReference}/nutrients" target="_blank" rel="noopener noreferrer">USDA FoodData Central · SR Legacy ${icon('arrow',12)}</a>`:''}${m.groq?`<small class="chat-origin">${providerLabel} · ${m.personalized?'reviewed evidence + your saved summary':'reviewed public evidence'}</small>`:''}${m.plan?.depth==='brief'&&m.plan.mode!=='review'?btn('More detail','rag-detail-'+s.messages.indexOf(m)):''}${privateAI&&m.source&&cards[0]?.url&&!m.ai?btn('AI explanation of this source','explain-'+m.source):''}${m.ai?`<small class="chat-origin">${m.fixture?'AI test · fictional example':'AI explanation · fixed public source'}</small>`:''}${m.saved?'<small class="chat-receipt">'+icon('check',12)+' Saved to dashboard</small>':''}${m.links?.length?`<div class="chat-actions">${m.links.map(k=>`<button type="button" class="chat-action" data-bot="${k}">${safe(k[0].toUpperCase()+k.slice(1))} ${icon('arrow',13)}</button>`).join('')}</div>`:''}</div></article>`;}).join('')+(s.pending?'<p class="chat-pending" role="status">Generating an answer from reviewed evidence…</p>':'');
  draft.innerHTML=draftCard(s);ctrl.innerHTML=`<div class="chat-actions">${controls(s,bot)}${s.phase==='idle'?examples[bot].map((t,i)=>btn(t,'example-'+i)).join(''):s.draft&&!s.phase.endsWith('review')?btn('Discard draft','discard'):''}</div>`;
  root.querySelector('[data-chat-notice]').textContent=ownerAI?'Your owner sign-in authorizes this sample test.':testerCode?'Tester code set for this tab only.':'AI explanations are off unless you enable private testing.';
 }
 function toLatest(){const scroll=root.closest('.thread-scroll');if(scroll)scroll.scrollTop=scroll.scrollHeight;}
 root.closest('.thread')?.addEventListener('kai:edit-saved-workout', e=>{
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
   if(!r.ok||typeof out.text!=='string'||!out.text.trim())throw new Error(typeof out.error==='string'?out.error:'The model returned no answer.');
   if(plan.mode!=='review'){if(explanations.size>=48)explanations.delete(explanations.keys().next().value);explanations.set(key,out.text);}
   say(s,out.text,{plan,groq:true,personalized:out.personalized===true});
  }catch(e){
   const message=e.name==='TimeoutError'||e instanceof TypeError?'The model is unavailable.':e.message;
   say(s,message);
   if(plan.mode!=='review'&&isCurrent())for(const id of plan.topics){const card=evidence[id];say(s,card.fact+' '+card.caveat,{evidence:id});}
  }finally{s.pending=false;if(root.isConnected){paint();toLatest();}}
 }
 function enter(text){if(!text||text.length>900||s.pending)return;user(s,text);answer(s,bot,text);s.compose='';input.value='';const plan=s.rag;s.rag=null;if(plan)void askGroq(plan);else{paint();toLatest();}}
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
 input.value=s.compose;input.addEventListener('input',()=>{s.compose=input.value;});input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();form.requestSubmit();}});
 form.addEventListener('submit',e=>{e.preventDefault();enter(input.value.trim());});
 root.querySelector('[data-chat-code]')?.addEventListener('submit',e=>{e.preventDefault();const f=e.target,code=String(new FormData(f).get('code')||'');f.reset();if(!/^[\w-]{32,128}$/.test(code)||/^(?:nvapi-|cfat_|gsk_|sb_secret_|mstrl_|AIza)/.test(code)){root.querySelector('[data-chat-notice]').textContent='Use a separate tester code, not an API key.';return;}testerCode=code;paint();});
 root.addEventListener('change',e=>{if(e.target.name!=='draft-date'||!s.draft||!s.phase.endsWith('review'))return;if(!e.target.validity.valid){e.target.reportValidity();e.target.value=s.draft.date;return;}s.draft.date=e.target.value;paint();const entry=draft.querySelector('.chat-date-edit');if(entry){entry.open=true;entry.querySelector('input')?.focus({preventScroll:true});}});
 root.addEventListener('click',async e=>{const a=e.target.closest('[data-chat]')?.dataset.chat;if(!a)return;
  if(a.startsWith('rag-detail-')){const plan=s.messages[Number(a.slice(11))]?.plan;if(plan&&plan.mode!=='review')await askGroq({...plan,depth:'detail'});return;}
  if(a==='memory-view'){await updateMemory('GET');return;}
  if(a==='memory-delete'){if(memForm&&!memForm.dataset.busy&&window.confirm('Delete the synced fitness memory? Local logs will stay on this device.'))await updateMemory('DELETE');return;}
  if(a==='memory-review'){if(memForm&&!memForm.dataset.busy)await askGroq({mode:'review',depth:'brief',topics:['volume']});return;}
  if(a==='open-ai-test'){const setup=root.querySelector('[data-ai-setup]');setup.hidden=false;setup.open=true;setup.scrollIntoView({block:'nearest'});setup.querySelector(ownerAI||testerCode?'[data-chat=run-fixture]':'[name=code]').focus({preventScroll:true});return;}
  if(a==='type'){input.focus();return;}
  if(a==='forget-code'){testerCode='';paint();return;}
  if(a.startsWith('example-')){enter(examples[bot][Number(a.slice(8))]);return;}
  if(a==='review-fitness'){enter('Review this workout');return;}
  if(a==='review-only'||a==='review-other'||a==='review-next'){enter({'review-only':'Only this session','review-other':'There was another session','review-next':'What should I do next?'}[a]);return;}
  if(a==='fit-yes'){enter('Yes, I trained');return;}
  if(a==='fit-no'){enter('No, rest day');return;}
  if(a.startsWith('preset-')){enter(Object.keys(presets)[Number(a.slice(7))]);return;}
  if(a.startsWith('group-')){enter(s.draft?.groups[Number(a.slice(6))]);return;}
  if(a.startsWith('reply-')){const replies={each:'Each',shared:'Shared',all:'All exercises',finisher:'Finisher only',dry:'Dry weight',cooked:'Cooked weight'};enter(replies[a.slice(6)]);return;}
  if(a.startsWith('food-type-')){enter(a.slice(10));return;}
  if(a==='fit-skip'||a==='food-skip'){enter('Skip');return;}
  if(a==='discard'&&s.draft){enter('Discard draft');return;}
  if(a==='use-focus'&&s.phase==='confirm-focus'){user(s,'Use my wording');acceptCustom(s);}
  else if(a==='edit-focus'&&s.draft){s.phase='focus';say(s,'Tell me what you trained in your own words.');}
  else if(a==='edit-fitness'&&s.phase==='fitness-review'){const items=s.draft.items;s.draft.preserveNotes=items.map(x=>({name:x.name.toLowerCase(),sets:x.sets}));s.draft.extraAsked=false;s.phase='exercises';s.compose=items.map(x=>{const d=detailsOf(x);return `${x.group&&x.group!=='Unassigned'?x.group+': ':''}${x.name}${d==='Details not entered'?'':' '+d.replace(/ × /g,'x').replace(/ · /g,' ')}${x.finisher?' as finisher':''}${x.toFailure?' [to failure]':''}`;}).join('\n');input.value=s.compose;say(s,'Edit the exercise list in the composer, then send it again. Nothing has been changed yet.');}
  else if(a==='edit-food'&&s.phase==='food-review'){s.draft.editMenu=!s.draft.editMenu;}
  else if(a.startsWith('food-row-')&&s.phase==='food-review'){const d=s.draft,i=Number(a.slice(9)),f=d.queue[i];if(!f)return;d.editMenu=false;d.pos=i;s.phase='food-edit-item';say(s,`What should replace “${foodGiven(f)}”? Enter just the corrected grams, or give the new portion and food name. The other foods stay in your draft.`);}
  else if(a==='save-fitness'&&s.phase==='fitness-review'){const d=s.draft;if(fitnessChatHasLog(d.date)&&!confirm('Replace the Fitness check-in for this date?'))return;const res=saveFitnessChatDraft({...d,groups:d.groups.length?d.groups:[d.label]});if(res){if(d.worked)s.lastWorkout=d.date;resetDraft(s);say(s,`${d.worked?'Workout':'Rest day'} saved for ${formatDay(d.date)}.`,{saved:true});}else say(s,'I couldn’t save that date. Nothing was changed.');}
  else if(a==='save-food'&&s.phase==='food-review'){const d=s.draft;if(saveNutritionChatDraft(d.date,d.items)){resetDraft(s);say(s,`Food entry saved for ${formatDay(d.date)}. Your dashboard totals have updated.`,{saved:true});}else say(s,'I couldn’t save that entry. Nothing was logged.');}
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
   }catch{say(s,'The private AI test could not connect. Local chat still works.');}finally{s.pending=false;if(root.isConnected){paint();toLatest();}}return;
  }else return;
  paint();toLatest();if(a.startsWith('edit-'))input.focus();
 });paint();
}
