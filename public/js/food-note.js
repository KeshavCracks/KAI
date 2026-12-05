const gramsUnit='grams?|gr(?:am)?s?|gms?|g|kg|kilograms?';
const portionUnit='plates?|bowls?|katoris?|cups?|slices?|servings?|pieces?|pcs?';
const stripLead=s=>s.trim().replace(/^(?:today[,:]?\s+)?(?:(?:i\s+)?(?:ate|eated|eat|had|have eaten|consumed|log|i['’]?ve\s+eaten)\s+|for\s+(?:lunch|dinner|breakfast)\s+i\s+(?:ate|eated|had)\s+)/i,'').replace(/[.!]+$/,'').trim();
const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
export const looksLikeMeal=s=>!/^\s*(?:log\s+(?:in|out)|\d+\s*(?:kcal|calories)\b)/i.test(s)&&/^(?:today[, ]+)?(?:(?:i\s+)?(?:ate|eated|had|have eaten|consumed|log)\s+|i['’]ve eaten\s+|for\s+(?:lunch|dinner|breakfast)\s+i\s+(?:ate|eated|had)\s+|[\d¼½¾⅓⅔⅛⅜⅝⅞])/i.test(s);
const num='(\\d+(?:\\.\\d+)?)';
const unitReg=new RegExp(`^${num}\\s*(${gramsUnit}|${portionUnit})\\s+(?:of\\s+)?(.+)$`,'i');
const reverseReg=new RegExp(`^(.+?)\\s+${num}\\s*(${gramsUnit}|${portionUnit})$`,'i');
const quantified=new RegExp(`^${num}(?:\\s*(${gramsUnit}))?(?:\\s+(?:in\\s+)?total)?[.!]?$`,'i');
const amount=(x,u)=>+x*(u&&/^(?:kg|kilo)/i.test(u)?1000:1);
export function gramsAnswer(s){
 const text=s.trim();if(/\b(?:each|per|not|or|between)\b|\d\s*[-–]\s*\d/i.test(text))return null;
 const clean=text.replace(/^(?:(?:both|the)(?: \d+)? (?:plates?|bowls?|portions?|rotis?)\s+(?:together\s+)?(?:were|weighed)\s+|(?:combined |total )?weight\s*(?:was|is|:)?\s*|(?:about|around|total(?:\s+is)?|it(?:\s+was|\s+weighed)|roughly)\s+)/i,'').replace(/\s+(?:cooked|combined|for both|together)(?=[.!]?$)/i,'').trim();
 const m=quantified.exec(clean);const g=m&&amount(m[1],m[2]);return Number.isFinite(g)&&g>=1&&g<=4000?g:null;
}
export function soyState(s){const raw=normalize(s);if(/\b(?:not|either|unsure|maybe|or)\b/.test(raw))return null;if(/\b(?:dry|uncooked|before (?:i )?(?:cooking|cooked|soaking|soaked))\b/.test(raw)&&!/\b(?:after|rehydrated)\b/.test(raw))return 'dry';if(/\b(?:cooked|rehydrated|soaked|boiled|after cooking|after soaking|wet)\b/.test(raw)&&!/\bdry\b/.test(raw))return 'cooked';return null;}
export function biryaniType(s){const v=normalize(s);if(/\b(?:not|without|maybe|unsure)\b/.test(v))return null;const matches=[['chicken',/\bchicken\b/],['vegetable',/\b(?:veg|vegetable|veggie)s?\b/],['mutton',/\b(?:mutton|lamb|goat)\b/],['egg',/\beggs?\b/],['paneer',/\bpaneer\b/],['other',/^(?:other|another|different|something else)$/]].filter(([,r])=>r.test(v));return matches.length===1?matches[0][0]:null;}
// Split run-on portions only at an explicit new quantity; leave recipe names and
// measurements like “roti with 5 g ghee” or “curd 100 g” intact.
const nextPortion=`${num}\\s*(?:${gramsUnit}|${portionUnit})\\s+(?:of\\s+)?[a-z]`;
const inlinePortion=new RegExp(`\\s+(?=${nextPortion})`,'ig');
const countedFood=/^\d+(?:\.\d+)?\s+(?:(?:plain|whole wheat)\s+)?(?:rotis?|roties|chapatis?|chapattis?|eggs?|bananas?|idlis?|dosas?|parathas?)$/i;
function separatePortions(clause){
 const rows=[];let from=0;
 for(const m of clause.matchAll(inlinePortion)){
  const prior=clause.slice(from,m.index).trim();
  if(!countedFood.test(prior)&&!unitReg.test(prior))continue;
  if(/\b(?:with|per|of|and|or|not|about|around|roughly|about the)\s*$/i.test(prior))continue;
  rows.push(prior);from=m.index+m[0].length;
 }
 return [...rows,clause.slice(from)];
}
const simpleFractions={'¼':.25,'½':.5,'¾':.75,'⅓':1/3,'⅔':2/3,'⅛':.125,'⅜':.375,'⅝':.625,'⅞':.875};
function normalizeFractions(line){
 const units=`(?:${gramsUnit}|${portionUnit})\\b`;
 return line.replace(new RegExp(`(?<![\\d/.-])(?:(\\d+)\\s+)?(\\d+)\\s*/\\s*(\\d+)(?=\\s*${units})`,'ig'),(raw,whole,n,d)=>{
  const portion=Number(d)>0?Number(n)/Number(d):NaN;
  return Number.isFinite(portion)&&portion>0&&(!whole||portion<1)?String(+(Number(whole??0)+portion).toFixed(6)):raw;
 }).replace(new RegExp(`(?<![\\d/.-])(?:(\\d+)\\s*)?([¼½¾⅓⅔⅛⅜⅝⅞])(?=\\s*${units})`,'ig'),(_,whole,f)=>String(+(Number(whole??0)+simpleFractions[f]).toFixed(6)));
}
const mealKey=s=>s.toLowerCase().replace(/\s+/g,' ').trim();
export const foodIdentity=(f)=>{
 if(f.kind==='roti'||f.kind==='soy')return f.kind;
 const label=normalize(f.label);if(/^(?:dal|daal|dahl|dhal)$/.test(label))return 'dal';
 return label;
};
export function parseMealNote(text){
 const seenMeals=new Set(),clauses=[];
 for(const rawLine of text.split(/\r?\n/)){
  const line=normalizeFractions(stripLead(rawLine)).replace(/\b([1-4]),(\d{3})(?=\s*(?:g|grams?)\b)/ig,'$1$2');if(!line)continue;
  const parts=line.replace(/\b(?:but|and)\s+(?=(?:i\s+)?(?:didn['’]t|did not) eat\b)/ig,'; ').split(/(?<!\d),|,(?!\d)|;|\s*\+\s*|\s+(?:and plus|and|plus)\s+(?=(?:\d|(?:no|some|a|one|two|three)\s))/i).flatMap(separatePortions);
  const key=mealKey(line),full=parts.length>1&&looksLikeMeal(line);
  if(full&&seenMeals.has(key))continue;
  if(full)seenMeals.add(key);clauses.push(...parts);
 }
 return clauses.map(raw=>stripLead(raw).replace(/^\s*(?:but\s+)?(?:i\s+)?(?:didn['’]t|did not) eat (?:the )?/i,'no ')).filter(Boolean).slice(0,13).map(raw=>{
  const start=unitReg.exec(raw),back=reverseReg.exec(raw),count=new RegExp(`^${num}\\s+(.+)$`,'i').exec(raw);
  let qty=start?+start[1]:back?+back[2]:count?+count[1]:null;
  const unit=(start?.[2]||back?.[3]||'').toLowerCase();let label=(start?.[3]||back?.[1]||count?.[2]||raw).trim();
  let grams=unit&&new RegExp(`^(?:${gramsUnit})$`,'i').test(unit)?amount(qty,unit):null;if(!grams||grams<1||grams>4000)grams=null;
  const norm=normalize(label);const no=/^(?:no|without|not)\b/.test(norm);let kind='standard';
  if(!no&&/\b(?:biryani|biriyani|briyani)\b/.test(norm))kind='biryani';else if(!no&&/\b(?:soya? (?:chunks?|nuggets?|granules?)|textured vegetable protein|tvp|meal maker)\b/.test(norm))kind='soy';else if(!no&&/^(?:plain )?(?:rotis?|roties|chapatis?|chapattis?)(?: plain)?$/.test(norm))kind='roti';
  if(qty!=null&&(!Number.isFinite(qty)||qty<=0))qty=null;
  return {raw,label,qty,unit,grams,kind,state:kind==='soy'?soyState(label):null,type:kind==='biryani'?biryaniType(label):null,no};
 });
}
export function parseLabelValues(s){
 if(!/\bper\s*100\s*(?:g|grams?)\b/i.test(s))return null;
 const kcal=/(\d+(?:\.\d+)?)\s*(?:kcal|calories)\b/i.exec(s);const macros=['protein','carbs?(?:ohydrates?)?','fat'].map(k=>new RegExp(`(\\d+(?:\\.\\d+)?)\\s*g\\s+(?:of\\s+)?${k}\\b`,'i').exec(s));
 if(!kcal||macros.some(x=>!x))return null;const v=[+kcal[1],...macros.map(x=>+x[1])];return v[0]<=900&&v.slice(1).every(x=>x<=100)&&v.slice(1).reduce((a,b)=>a+b,0)<=101?v:null;
}
