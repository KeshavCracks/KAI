import {searchEvidence} from './evidence-search.mjs?v=2';
export const questionShape=text=>/^(?:how|why|what|can|could|should|where|when|which|do|does|is|are|will|would|compare|explain)\b|\?/i.test(text);
export function ragIntent(bot,text,now=Date.now()){
 if(typeof text!=='string'||text.length>900||!questionShape(text))return null;
 const query=text.split('?')[0].replace(/\b(?:in detail|more detail|in depth|walk me through)\b/ig,'');
 if(/\b(?:what (?:is|was) my|how much (?:did i|am i getting)|(?:cure|treat) (?:my|a)|(?:my|i have) (?:symptoms?|rash|pain)|what(?:’s| is) wrong with|stack trace|write code|sort an array|how many calories (?:are |is )?in)\b/i.test(query))return null;
 const first=searchEvidence(bot,query,now)[0];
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
