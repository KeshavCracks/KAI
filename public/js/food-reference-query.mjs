import {foodReferences,foodReferenceMeta} from './usda-food-reference.mjs?v=1';
const labels=['Energy','Protein','Carbohydrate','Fat','Fibre','Sodium'];
const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[’']/g,'').replace(/\s+/g,' ').trim();
const byAlias=new Map();
for(const row of foodReferences)for(const a of row[4]){const key=norm(a);if(!byAlias.has(key))byAlias.set(key,[]);byAlias.get(key).push(row);}
const qty=/^(?:about\s+|exactly\s+)?(\d+(?:\.\d+)?)\s*(kg|kilograms?|g|grams?)\s+(?:of\s+)?/;
const stateTokens=/\b(?:raw|dry|uncooked|cooked|boiled|hard[- ]boiled|roasted)\b/g;
function state(x){return {uncooked:'dry','hard-boiled':'cooked','hard boiled':'cooked',boiled:'cooked'}[x]??x;}
const finite=n=>Number.isFinite(n)&&n>=1&&n<=4000;
const fmt=n=>new Intl.NumberFormat('en-IN',{maximumFractionDigits:1}).format(n);
export function queryFoodReference(text){
 if(typeof text!=='string'||text.length>240)return null;
 const q=norm(text).replace(/[?!.,]+$/,'');
 if(/^(?:i |we |log |add |ate |ate\b|had\b|save )/.test(q))return null;
 const match=/^(?:how (?:many|much) |what (?:are|is) (?:the )?|show (?:me )?(?:the )?)?(calories?|kcal|energy|protein|carbs?|carbohydrates?|fat|fib(?:re|er)|sodium|nutrition(?:al values)?|macros?)\s+(?:(?:is|are)\s+)?(?:in|for|of)\s+(.+)$/.exec(q);
 if(!match)return null;
 const [,metric,target]=match, amount=qty.exec(target),g=amount?Number(amount[1])*(amount[2].startsWith('k')?1000:1):100;
 const fail=text=>({text,id:null});
 if(!amount&&/\d|\b(?:cups?|bowls?|servings?|pieces?|plates?|oz|ml|tablespoons?|teaspoons?|slices?)\b/.test(target))return fail('What’s the total edible weight in grams? KAI won’t convert bowls, counts, millilitres, or servings to grams for this lookup.');
 if(!finite(g))return fail('Use a total edible weight from 1 to 4,000 g for this lookup.');
 const raw=(amount?target.slice(amount[0].length):target).replace(/^(?:some|plain)\s+/,'');
 const states=[...new Set((raw.match(stateTokens)??[]).map(state))];
 if(states.length>1)return fail('Was that weight recorded before or after cooking? Use one preparation and one edible weight.');
 const name=raw.replace(stateTokens,' ').replace(/[,()]/g,' ').replace(/\s+/g,' ').trim();
 const rows=byAlias.get(raw)??byAlias.get(name);
 const unmatched=()=>fail('I don’t have an exact reference for that food and preparation. Try a plain food with its preparation and grams, or use the nutrition label. I haven’t logged anything.');
 if(!rows)return unmatched();
 const kind=states[0];
 const candidates=kind?rows.filter(r=>r[3]===kind||(kind==='raw'&&r[3]==='dry')):rows;
 if(!candidates.length)return unmatched();
 if(candidates.length>1)return fail(`For ${rows[0][2]}, was it weighed ${rows.some(x=>x[3]==='dry')?'dry or cooked':'raw or cooked'}? The nutrition per gram differs.`);
 const [id,label,,preparation,,values]=candidates[0];
 if(!kind&&preparation==='roasted')return fail(`Is that ${rows[0][2]} roasted? This reference is only for the roasted version.`);
 if(!kind&&preparation==='cooked')return fail(`Is that ${rows[0][2]} cooked? I only have a cooked reference for it.`);
 if(!kind&&preparation==='dry'&&/^(?:red lentils|whole wheat flour)$/.test(rows[0][2]))return fail(`Was the ${rows[0][2]} weighed dry? This reference applies only to the dry version.`);
 const find=[/^(?:calorie|kcal|energy)/,/^protein/,/^carb/,/^fat/,/^fib/,/^sodium/].findIndex(r=>r.test(metric));
 const idx=find<0?[0,1,2,3,4,5]:[find];
 const parts=idx.map(i=>`${labels[i]}: ${values[i]===null?'not available':fmt(values[i]*g/foodReferenceMeta.basis)+' '+foodReferenceMeta.units[i]}`);
 return {id,text:`${label} · ${fmt(g)} g edible weight${amount?'':' (reference basis)'}\n${parts.join(' · ')}.\nUSDA reference estimate, not a measurement of your food. Nothing was logged.`};
}
