import {sleepLossIntent,sleepLossReply,sleepPublicQuestion} from './sleep-intent.mjs?v=1';
import {queryFoodReference} from './food-reference-query.mjs?v=1';
import {ragIntent,questionShape,trainingDefinition} from './rag-intent.mjs?v=5';
import {evidence} from './evidence.mjs?v=4';
export const specialties={overall:{name:'Overall',art:'overall'},fitness:{name:'Fitness',art:'fitness',work:'Picking gym days'},nutrition:{name:'Nutrition',art:'nutrition',work:'Planning easy meals'},sleep:{name:'Sleep & Recovery',art:'sleep',work:'Planning wind-downs'},skincare:{name:'Skincare',art:'skincare',work:'Keeping routines simple'}};
export const sample='Help me plan two gym days, simple meals, and better sleep around late work nights.';
export const starter=['Plan my week','Quick meal prep','Night routine'];
const dayWords=/\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/g;
const planTopics={fitness:'(?:gym|exercise|training|workouts?|fitness)',nutrition:'(?:meals?|meal prep|food|nutrition|diet)',sleep:'(?:sleep|bedtime|wind[ -]?down)',skincare:'(?:skin ?care|routine|sunscreen)'};
const countWords={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12};
function sessionCount(q){
 const m=q.match(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d+)\s+(?:(?:gym|home|at-home|training)\s+)?(?:workouts?|sessions?|(?:gym |training )?days?)\b/);
 // Plain “two days” is not a workout count unless a gym/training modifier is present.
 if(!m||/^[\w]+ days?$/i.test(m[0]))return null;
 if(/\b(?:not|no|instead of|rather than)\s*$/i.test(q.slice(0,m.index)))return null;
 return countWords[m[1]]??Number(m[1]);
}
const startingPlanPatch=text=>revisePlan({request:text,patch:{}},`Actually ${text}`)?.patch??{};
export function revisePlan(previous,text){
 if(!previous||!/^(?:actually|instead|change|switch|make (?:it|that)|skip|remove|add|include|no gym|at home|not |don['’]t|i can(?:not|['’]t)|only)\b/i.test(text.trim()))return null;
 const q=text.toLowerCase(),prior=previous.patch??startingPlanPatch(previous.request),patch={...prior,excluded:new Set(prior.excluded??[])};
 if(/\b(?:no gym|at[ -]home|home workouts?|can['’]t (?:go to|use) (?:the )?gym)\b/.test(q))patch.noGym=true;
 else if(/\b(?:use (?:the )?gym|back at (?:the )?gym|gym instead|i can go to the gym)\b/.test(q)&&!/\b(?:can['’]t|cannot|don['’]t)\b/.test(q))patch.noGym=false;
 for(const [topic,words] of Object.entries(planTopics)){
  if(new RegExp(`\\b(?:skip|remove|exclude|drop|no|don['’]t (?:include|plan))\\s+(?:the |my |a )?${words}\\b`,'i').test(q)&&!(topic==='fitness'&&/\bno gym\b/.test(q)&&!/\b(?:skip|drop|remove|no) (?:the )?(?:workout|training|exercise)\b/.test(q)))patch.excluded.add(topic);
  if(new RegExp(`\\b(?:add|include|bring back)\\s+(?:the |my )?${words}\\b`,'i').test(q)&&!new RegExp(`don['’]t (?:add|include)\\s+(?:the |my )?${words}\\b`,'i').test(q)){patch.excluded.delete(topic);patch.added=[...new Set([...(patch.added??[]),topic])];}
 }
 const count=sessionCount(q);
 if(count!==null)patch.count=count;
 const only=q.match(/\bonly (?:the )?(sleep|bedtime|meals?|nutrition|fitness|workouts?|skincare)(?=[,.!? ]|$)/)?.[1];
 if(only){const keep=/sleep|bedtime/.test(only)?'sleep':/meal|nutrition/.test(only)?'nutrition':/fitness|workout/.test(only)?'fitness':'skincare';patch.excluded=new Set(Object.keys(planTopics).filter(k=>k!==keep));patch.added=[keep];}
 const days=q.match(dayWords),reject=new Set([...q.matchAll(/\b(?:not|except|can['’]t|cannot)\s+(?:do |on )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/g)].map(x=>x[1]));
 if(days?.length){const allowed=days.filter(d=>!reject.has(d));patch.days=[...new Set(allowed.length?allowed:(previous.patch?.days??(previous.request.toLowerCase().match(dayWords)??[])).filter(d=>!reject.has(d)))];}
 const changed=patch.noGym!==previous.patch?.noGym||patch.count!==previous.patch?.count||JSON.stringify([...patch.excluded])!==JSON.stringify([...(previous.patch?.excluded??[])])||JSON.stringify(patch.added)!==JSON.stringify(previous.patch?.added)||JSON.stringify(patch.days)!==JSON.stringify(previous.patch?.days);
 return changed||count!==null||only||days?.length||/\b(?:no gym|at[ -]home|home workouts?)\b/.test(q)?{request:previous.request,patch}:null;
}
export function route(text,bot='overall',patch={}){
 const concern=sleepLossIntent(text);if(concern)return {text:sleepLossReply(concern),parts:[],sleepConcern:concern};
 const q=text.toLowerCase().trim();
 const mentioned=revisePlan({request:text},`Actually ${q}`)?.patch;
 patch={...mentioned,...patch,excluded:new Set(patch.excluded??mentioned?.excluded??[])};
 if(/\b(?:chest pain|trouble breathing|shortness of breath|allergic reaction|diagnose|medication|fainted|suicid\w*|eating disorder)\b/i.test(q))return {text:'KAI can help with general habits, but it can’t assess symptoms, a crisis, or medication. For a personal medical concern, contact a qualified professional; if it might be urgent, seek urgent help.',parts:[]};
 if(bot==='nutrition'||bot==='overall'){
  const food=queryFoodReference(text);if(food)return {text:food.text,...(food.id?{sources:[{title:'USDA FoodData Central',url:`https://fdc.nal.usda.gov/food-details/${food.id}/nutrients`}]}:{}),parts:[]};
 }
 if(/\b(?:review|enough|how was|assess|evaluate)\b.{0,40}\b(?:workout|session)\b|\bworkout\b.{0,24}\benough\b/i.test(q))return {text:'You can review a saved workout in the Fitness workspace. Save a session first, then ask “Was my last workout enough?” there. The planner here hasn’t read your workout logs.',tool:'fitness',parts:[]};
 const firstQuestion=q.split('?')[0];
 const domain=bot==='overall'?( /\b(?:training|strength|cardio|workout|gym|exercise|hypertrophy|lifting|talk test)\b/.test(firstQuestion)?'fitness':/\b(?:sleep|bedtime|nap|caffeine)\b/.test(firstQuestion)?'sleep':/\b(?:skincare|sunscreen|acne|moisturizer)\b/.test(firstQuestion)?'skincare':/\b(?:nutrition|diet|meal|protein|vegetables|fibre|fiber)\b/.test(firstQuestion)?'nutrition':bot):bot;
 if(['fitness','overall'].includes(bot)){const definition=trainingDefinition(text);if(definition)return {text:definition,parts:[]};}
 const route=ragIntent(domain,domain==='sleep'?sleepPublicQuestion(text):text);if(route){const refs=route.topics.map(k=>evidence[k]);return {text:refs.map(x=>`${x.fact} ${x.caveat}`).join('\n\n'),sources:refs.map(x=>({title:x.title,url:x.url})),knowledgePlan:route,parts:[]};}
 const personal=/\b(?:i (?:ate|had|slept|went to bed|woke up|lifted|trained|did)|my (?:logs?|sleep|workout|routine|meals?|summaries))\b/i.test(q);
 if(personal&&!/\b(?:plan|build|make|suggest|prepare)\b/i.test(q)&&!patch.excluded?.size){
  const key=/\b(?:ate|meals?|food|nutrition|protein|calories)\b/.test(q)?'nutrition':/\b(?:slept|sleep|bed|woke)\b/.test(q)?'sleep':/\b(?:skin|skincare|routine)\b/.test(q)?'skincare':/\b(?:trained|workout|squats?|sets|lifted)\b/.test(q)?'fitness':'overall';
  return {text:`Open ${specialties[key].name} chat to check or draft that record. This planner hasn’t changed any logs.`,parts:[],handoff:key};
 }
 const wantsPlan=/\b(?:plan|prepare|prep|ideas|suggest|build|make|start|routine|help me)\b/.test(q);
 if(questionShape(text)&&!wantsPlan&&!patch.excluded?.size)return {text:'I don’t have a reviewed answer to that question. Try naming one specific topic, or open the specialist for help with your own records. Nothing was logged.',parts:[],needsClarification:true};
 let selected=bot!=='overall'?[bot]:['fitness','nutrition','sleep','skincare'].filter(k=>({fitness:/\b(?:gym|train\w*|workout\w*|fitness|exercise)\b/,nutrition:/\b(?:meal\w*|food|nutrition|prep|cook\w*)\b/,sleep:/\b(?:sleep|bedtime|wind[ -]?down|rest|late work|night routine)\b/,skincare:/\b(?:skin\s*care|cleanser|sunscreen|moisturiz\w*)\b/})[k].test(q));
 if(!selected.length&&/plan.*week|weekly plan/.test(q))selected.push('fitness','nutrition','sleep');
 selected=[...new Set([...selected,...(patch.added??[])])].filter(k=>!patch.excluded?.has(k));
 const days=patch.days??[...new Set(q.match(dayWords)??[])];
 if(patch.excluded?.size&&!selected.length)return {text:'I removed those suggestions. Nothing is scheduled or written to your logs.',parts:[],planChoice:true};
 const late=/\b(?:late|shift|overtime|work nights)\b/.test(q),noGym=patch.noGym??/\b(?:no gym|at[ -]home|home workouts?)\b/.test(q),quick=/\b(?:quick|easy|simple|busy|prep)\b/.test(q),plant=/\b(?:vegetarian|vegan|plant.based)\b/.test(q);
 if(selected.includes('fitness')&&patch.count!==undefined&&(patch.count<1||patch.count>7))return {text:'For a weekly plan, choose one to seven workout sessions, or say “skip workouts”. I haven’t changed the plan.',parts:[],invalidPlan:true};
 const parts=selected.map(k=>{
  if(k==='fitness'){
   const explicitTwo=/\b(?:two|2)\s+(?:gym |home |at.home |training )?(?:workouts?|sessions?|days?)\b/.test(q);
   const n=patch.count??(days.length===1&&!explicitTwo||/\b(?:one|a single|1|a gym)\s+(?:gym |training )?(?:workouts?|sessions?|days?)\b/.test(q)?1:2);
   const chosen=days.slice(0,n).map(x=>x[0].toUpperCase()+x.slice(1));
   return {key:k,title:`${['','One','Two','Three','Four','Five','Six','Seven'][n]} ${noGym?'at-home':'gym'} ${n===1?'session':'sessions'}`,icon:'tasks',detail:`${chosen.length?'Use '+chosen.join(', ').replace(/, ([^,]*)$/,' and $1')+'.'+(chosen.length<n?' Choose '+(n-chosen.length===1?'one more day that fits.':`${n-chosen.length} more days that fit.`):''):n===1?'Choose one day that fits.':`Choose ${n} days with enough time for a session.`} ${noGym?'Use movements you already know that fit the space and equipment you have.':'Start with familiar movements and note your sets, reps, and effort so you can review what you did.'}`};
  }
  if(k==='nutrition')return {key:k,title:quick?'Easy meals':'Meal plan',icon:'bars',detail:plant?'Prep a plant-based base: for example, rajma or lentils, rice, and a vegetable you enjoy. Keep a backup meal for busy nights.':quick?'Prep one base and two ways to use it: rice or roti, a protein such as dal or tofu, and vegetables. Keep a backup for a late night.':'Choose a couple of repeatable meals with food you already have. Record the actual portion if you want a nutrition estimate.'};
  if(k==='sleep')return {key:k,title:'Wind-down plan',icon:'target',detail:late?'Pick a wake time you can keep. For a late work night, choose a shorter wind-down you can realistically repeat instead of trying to fit your whole evening routine in.':'Pick a realistic wake time, then work backwards to choose a wind-down you can repeat. Track time in bed separately from how well you slept.'};
  return {key:k,title:'Simple routine',icon:'target',detail:'Start with products you already use: a gentle cleanser, moisturizer, and daytime sun protection. KAI won’t assess reactions or pick a treatment.'};
 });
 if(!parts.length)return {text:'I can help sketch a week, prep simple meals, or plan a wind-down. Tell me which area you want to work on and one constraint, like late shifts or no gym access. You can also open a specialist’s dashboard under Agents.',parts:[],needsClarification:true};
 return {text:parts.length>1?`I’ll bring ${parts.map(x=>specialties[x.key].name).join(', ').replace(/, ([^,]*)$/,' and $1')} into one starting plan.`:`Here’s a starting point from ${specialties[parts[0].key].name}.`,parts};
}
