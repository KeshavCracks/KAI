// Parse only explicit facts. Unknown names are not corrected into a different exercise.
const muscleNames={chest:'Chest',pec:'Chest',pecs:'Chest',bicep:'Biceps',biceps:'Biceps',tricep:'Triceps',triceps:'Triceps',shoulder:'Shoulders',shoulders:'Shoulders',delt:'Shoulders',delts:'Shoulders',back:'Back',lat:'Back',lats:'Back',legs:'Legs',leg:'Legs',quad:'Quads',quads:'Quads',hamstring:'Hamstrings',hamstrings:'Hamstrings',glute:'Glutes',glutes:'Glutes',calf:'Calves',calves:'Calves',core:'Core',abs:'Core',cardio:'Cardio / sport',arm:'Arms',arms:'Arms',forearm:'Forearms',forearms:'Forearms'};
export const presets={Push:['Chest','Shoulders','Triceps'],Pull:['Back','Biceps'],Legs:['Legs'],'Full body':['Full body'],'Cardio / sport':['Cardio / sport']};
const listWords=Object.keys(muscleNames).sort((a,b)=>b.length-a.length).join('|');
const known=[[/^(?:cycling|(?:indoor |outdoor )?(?:bike ride|biking)|treadmill (?:walk|run)|walking|jogging|swimming|running|jump rope)$/i,'Cardio / sport'],[/\b((?:bench|bemch) press|pec deck|chest press|chest fl(?:y|ies)|cable fl(?:y|ies)|push[ -]?ups?)\b/i,'Chest'],[/\b((?:beiceps?|biec(?:e)?ps?|biceps?) curls?|hammer curls?|preacher curls?|spider curls?)\b/i,'Biceps'],[/\b(pushdowns?|skull ?crushers?|triceps? extensions?)\b/i,'Triceps'],[/\b(overhead press|shoulder press|lateral raises?)\b/i,'Shoulders'],[/\b(lat pulldowns?|pull[ -]?ups?|barbell rows?|cable rows?|dumbbell rows?)\b/i,'Back'],[/\b(calf raises?|calf press(?:es)?)\b/i,'Calves'],[/\bleg extensions?\b/i,'Quads'],[/\b(?:leg|hamstring) curls?\b/i,'Hamstrings'],[/\b(?:wrist|forearms?) curls?\b/i,'Forearms'],[/\b(squats?|leg press|lunges?)\b/i,'Legs']];
export const knownExerciseGroup=name=>known.find(([pattern])=>pattern.test(name))?.[1]??null;
const subgroups={Legs:['Calves','Quads','Hamstrings','Glutes'],Arms:['Biceps','Triceps','Forearms']};
export function groupsOverlap(a,b){return a===b||[a,b].some(g=>['Full body','Other'].includes(g))||subgroups[a]?.includes(b)===true;}
const unique=x=>[...new Set(x)];
export function focusFromText(input){
 const clean=input.trim().replace(/^(?:(?:yeah|yes)[,.! ]+)?(?:(?:i\s+)?(?:trained|worked|did|hit|focused on)\s+)?/i,'').replace(/\s+today[.!]?$/i,'').replace(/[.!]$/,'');
 const preset=Object.keys(presets).find(k=>k.toLowerCase()===clean.toLowerCase());
 if(preset)return {label:preset,groups:[...presets[preset]]};
 const matches=clean.match(new RegExp(`\\b(?:${listWords})\\b`,'gi'))??[];
 const rest=clean.replace(new RegExp(`\\b(?:${listWords}|and|plus|n|day|workout)\\b`,'gi'),'').replace(/[\s,&+/–-]/g,'');
 if(matches.length&&!rest){const groups=unique(matches.map(x=>muscleNames[x.toLowerCase()]));return {label:groups.join(' + '),groups};}
 return null;
}
export const groupFromText=input=>focusFromText(input)?.groups??[];
function item(raw){
 let line=raw.trim().replace(/^\s*(?:\d+[.)]\s|[-•]\s+)/,'').replace(/^(?:i\s+)?(?:also did|and did|did)\s+/i,'').replace(/[.!]$/,'').trim();
 let explicit=null;const prefix=/^([^:]{2,40}):\s*(.+)$/.exec(line);if(prefix){const m=focusFromText(prefix[1]);if(m?.groups.length===1){explicit=m.groups[0];line=prefix[2];}}
 const found={name:'',group:explicit,sets:null,reps:null,load:null,unit:null,duration:null};
 const tail=/\s+(\d{1,2})\s*(?:[x×]\s*|sets?\s+(?:of\s+)?)(\d{1,3})(?:\s*reps?)?(?:\s*(?:(?:@|at|with|using)\s*)?(\d+(?:\.\d+)?)\s*(kg|kgs|lbs?|pounds?))?$/i.exec(line);
 if(tail&&+tail[1]>0&&+tail[1]<=30&&+tail[2]>0&&+tail[2]<=200&&(!tail[3]||+tail[3]<=1500)){found.sets=+tail[1];found.reps=+tail[2];if(tail[3]){found.load=+tail[3];found.unit=/^kg/i.test(tail[4])?'kg':'lb';}line=line.slice(0,tail.index);}
 else{const duration=/\s+(\d+(?:\.\d+)?)\s*(?:min|mins|minutes)$/i.exec(line);if(duration&&+duration[1]>0&&+duration[1]<=600){found.duration=+duration[1];line=line.slice(0,duration.index);}else{const load=/\s+(?:(?:@|at|with|using)\s*)?(\d+(?:\.\d+)?)\s*(kg|kgs|lbs?|pounds?)$/i.exec(line);if(load&&+load[1]<=1500){found.load=+load[1];found.unit=/^kg/i.test(load[2])?'kg':'lb';line=line.slice(0,load.index);}const reps=/\s+(\d{1,3})\s*reps?$/i.exec(line);if(reps&&+reps[1]>0&&+reps[1]<=200){found.reps=+reps[1];line=line.slice(0,reps.index);}const sets=/\s+(\d{1,2})\s*sets?$/i.exec(line);if(sets&&+sets[1]>0&&+sets[1]<=30){found.sets=+sets[1];line=line.slice(0,sets.index);}}}
 found.name=line.trim();return found;
}
export function parseExerciseList(input,groups){
 const chunks=input.split(/\n|;|,(?!\s*\d)|\s+and\s+(?=(?:i\s+)?(?:did\s+)?[a-z])/i).map(x=>x.trim()).filter(Boolean);
 if(!chunks.length||chunks.length>12)return null;
 const moves=chunks.map(item);
 // Uncertain prose, invalid or unresolved numerical formats need a clearer restatement.
 if(moves.some((x,i)=>!x.name||x.name.length>100||!/[a-z\p{L}]/iu.test(x.name)||/\d\s*[x×]\s*\d|\d\s*(?:sets?|reps?|kg|lbs?|mins?)\b|\b(?:maybe|not sure|don['’]t|didn['’]t|forgot)\b/i.test(x.name)||/^(?:no|not|without)\s/i.test(x.name)||/^\d+$/.test(chunks[i])))return null;
 for(const x of moves){if(x.group)continue;const hit=knownExerciseGroup(x.name);if(hit)x.group=hit;else if(groups.length===1)x.group=groups[0];}
 return moves;
}
export function parseExtraDetails(s){const x=item('Exercise '+s);return x.name==='Exercise'&&(x.sets!=null||x.reps!=null||x.load!=null||x.duration!=null)?x:null;}
export function detailsOf(x){return [x.sets!=null&&x.reps!=null?`${x.sets} × ${x.reps}`:x.reps!=null?`${x.reps} reps`:x.sets!=null?`${x.sets} sets`:null,x.load!=null?`${x.load} ${x.unit}`:null,x.duration!=null?`${x.duration} min`:null].filter(Boolean).join(' · ')||'Details not entered';}

// Spoken logs can contain a set count that applies to multiple exercises. Keep that scope unresolved until confirmed.
export function parseSpokenWorkout(text,groups=[]){
 let line=text.trim().replace(/^(?:(?:today\s*[:,]?\s*)?(?:i\s+)?(?:did|completed|also did)\s+)/i,'').replace(/[.!]+$/,'');
 if(!line||line.length>900||/\b(?:didn['’]t|did not|maybe|not sure|forgot)\b/i.test(line))return null;
 let effort=null;const end=/\s*(?:,\s*)?(all\s+)?(?:to|till|until|til)\s+(?:muscle\s+)?failure(\s+all)?$/i.exec(line);
 if(end){effort=end[1]||end[2]?'all':'failure';line=line.slice(0,end.index).trim();}
 let scoped=null;const scopes=[],items=[],unparsed=[];
 const chunks=line.split(/(\n|;|,\s*|\s+(?:and then|then|and|plus)\s+(?=(?:\d|[a-z])))/i);
 if(chunks.length>23)return null;
 for(let j=0;j<chunks.length;j+=2){
  const raw=chunks[j].trim();if(!raw)continue;
  if(j&&/[;\n]|\bthen\b/.test(chunks[j-1]))scoped=null;
  let value=raw.replace(/^\s*(?:then\s+)?(?:i\s+)?(?:also did|did)\s+/i,'');
  const failureTag=/\s+\[to failure\]$/i.test(value);if(failureTag)value=value.replace(/\s+\[to failure\]$/i,'');
  const finisher=/\s+(?:as\s+)?(?:(?:a|the|my)\s+)?(?:finisher|finish(?:er)?|finsinher|finsh(?:er)?|finsher)$/i.exec(value);
  if(finisher){value=value.slice(0,finisher.index).trim();scoped=null;}
  const leading=/^(\d{1,2})\s*sets?\s+(?:of|for)\s+(.+)$/i.exec(value);
  if(leading){if(+leading[1]<1||+leading[1]>30){unparsed.push(raw);scoped=null;continue;}scoped={sets:+leading[1],indices:[]};scopes.push(scoped);value=leading[2];}
  const prefix=/^(\d{1,3}\s*(?:reps?|[x×]\s*\d{1,3})(?:\s+of)?)[ ]+(.+)$/i.exec(value);
  if(prefix)value=prefix[2]+' '+prefix[1].replace(/\s+of$/i,'');
  const item=parseExerciseList(value,groups)?.[0];
  if(!item){unparsed.push(raw);scoped=null;continue;}
  if(scoped&&item.sets==null)scoped.indices.push(items.length);
  if(item.sets!=null&&!leading)scoped=null;
  if(!item.group){if(/\b(?:chest fl(?:y|ies)|pec fl(?:y|ies))\b/i.test(item.name))item.group='Chest';else if(/\b(?:beiceps?|biec(?:e)?ps?|biceps?|hammer|spider|preacher) curls?\b/i.test(item.name))item.group='Biceps';else if(/\b(?:forearms?|wrist) curls?\b/i.test(item.name))item.group='Forearms';else item.group=known.find(([r])=>r.test(item.name))?.[1]??null;}
  if(finisher)item.finisher=true;
  if(failureTag)item.toFailure=true;
  items.push(item);
 }
 if(!items.length)return null;
 if(effort==='all'||(effort==='failure'&&items.length===1&&!unparsed.length)){for(const x of items)x.toFailure=true;effort=null;}
 const ambiguous=scopes.filter(x=>x.indices.length>1);
 for(const x of scopes)if(x.indices.length===1)items[x.indices[0]].sets=x.sets;
 return {items,scopes:ambiguous,effort,unparsed,append:line!==text.trim()||scopes.length>0||!!effort||items.some(x=>x.finisher)};
}
