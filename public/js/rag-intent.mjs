import {searchEvidence} from './evidence-search.mjs?v=2';
export const questionShape=text=>/^(?:how|why|what|can|could|should|where|when|which|do|does|is|are|will|would|compare|explain)\b|\?/i.test(text);
export function trainingDefinition(text){
 if(/^(?:what (?:is|are) (?:an? )?(?:sets?|reps?|repetitions?)|what do (?:sets?|reps?) mean|what (?:is|['’]s) the difference between (?:sets? and reps?|reps? and sets?)|what['’]s (?:an? )?(?:set|rep))[?.! ]*$/i.test(text.trim()))return 'A rep is one repetition of an exercise. A set is a group of reps done together. For example, 3 × 8 means 3 sets of 8 reps.';
 if(/^(?:what (?:is|does) (?:a )?(?:finisher|training to failure|to failure)(?: mean)?|what does (?:a )?finisher mean)[?.! ]*$/i.test(text.trim()))return 'A finisher is an exercise or short block done at the end. Training to failure means reaching the point where you can’t complete another repetition with the intended form. Neither term tells me how many sets or reps you did.';
 return null;
}
export function ragIntent(bot,text,now=Date.now()){
 if(typeof text!=='string'||text.length>900||!questionShape(text)||(['fitness','overall'].includes(bot)&&trainingDefinition(text)))return null;
 const query=text.split('?')[0].replace(/\b(?:in detail|more detail|in depth|walk me through)\b/ig,'');
 if(/\b(?:what (?:is|was) my|how much (?:did i|am i getting)|(?:cure|treat) (?:my|a)|(?:my|i have) (?:symptoms?|rash|pain)|what(?:’s| is) wrong with|stack trace|write code|sort an array|how many calories (?:are |is )?in)\b/i.test(query))return null;
 let search=query;
 // Narrow aliases for natural phrasings that the reviewed cards actually cover.
 if(bot==='sleep'||bot==='overall'){
  if(/^(?:how much sleep (?:do|should) adults (?:generally )?(?:need|get)|how many hours (?:of )?sleep do adults need)$/i.test(query.trim()))search='sleep duration adults';
  else if(/\b(?:caffeine|coffee|energy drink)\b/i.test(query)&&/\b(?:sleep|bedtime|before bed|fall asleep)\b/i.test(query)&&/\b(?:affect|timing|late|\d{1,2}(?::\d{2})? ?[ap]m)\b/i.test(query))search='caffeine timing sleep';
  else if(/\b(?:phone|screens?|devices?)\b/i.test(query)&&/\b(?:wind[ -]?down|before bed|bedtime)\b/i.test(query))search='screens before bed';
 }
 if((bot==='skincare'||bot==='overall')&&/\b(?:spf|sunscreen)\b/i.test(query)&&/\b(?:waterproof|water.resistan\w*)\b/i.test(query)&&!(/\bcompare|versus|vs\b/i.test(query)))search='waterproof sunscreen';
 if((bot==='fitness'||bot==='overall')&&/\b(?:get stronger|build muscle|strength)\b/i.test(query)&&/\b(?:dumbbells?|weights?|machines?|equipment)\b/i.test(query)&&/\b(?:home|gym)\b/i.test(query))search='home resistance training equipment';
 const first=searchEvidence(bot,search,now)[0];
 const explicit=/\b(?:versus|vs\.?|compare|difference between|differ from)\b/i.test(query);
 const parts=query.split(/\s+(?:and|versus|vs\.?|differ(?:s)? from)\s+/i);
 let pair=null;
 if(parts.length===2){
  const left=searchEvidence(bot,parts[0],now)[0],right=searchEvidence(bot,parts[1].split(/\b(?:affect|influence|change)\b/i)[0],now)[0];
  if(left&&right&&left.card.id!==right.card.id&&(explicit||(left.coverage>=0.7&&right.coverage>=0.7)))pair=[left.card.id,right.card.id].sort();
 }
 // Comparisons require support for both sides, unless a single note explicitly covers the terms.
 if(!pair&&(!first||(explicit&&!first.match)))return null;
 return {topics:pair??[first.card.id],mode:pair?'relate':'answer',depth:/\b(?:in detail|more detail|in depth|walk me through)\b/i.test(text)?'detail':'brief'};
}
