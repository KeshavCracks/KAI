import {evidence,isCurrent} from './evidence.mjs?v=4';
const common=new Set('a an the of or and in on at as to for from with by into is are was were be been being can could would should do does did need mean means what how why who when where which will i you they it this that my your their there me can please tell explain compare versus vs different difference between about help better make work works use using affect more much many any not want avoid most going training train workout exercise daily day time often skin sleep food adult general healthy health result naturally contain put'.split(' '));
const synonyms=Object.freeze({hypertrophy:'growth',lifting:'lift',lifts:'lift',lifter:'lift',resistance:'lift',workouts:'workout',gym:'gym',strengthening:'strength',fibre:'fiber',chapatti:'roti',chapati:'roti',roties:'roti',sugars:'sugar',skincare:'skincare',moisturiser:'moisturizer',sunblock:'sunscreen',screening:'screening',spots:'pimple',pimples:'pimple',popping:'pop',picking:'pick',popped:'pop',waterproof:'waterproof',waking:'wake',waketime:'wake',awakenings:'wake',nap:'nap',naps:'nap',napping:'nap',reapplication:'reapply',reapplied:'reapply',swimming:'swim',sweating:'sweat',processed:'processed',branded:'branded',weeknights:'weeknight'});
const normalized=text=>text.normalize('NFKD').toLowerCase().replace(/\bskin[ -]care\b/g,'skincare').replace(/\b(?:pick|select)(?: a)? sunscreen\b/g,'choose sunscreen').replace(/\b(\w+)[’']s\b/g,'$1');
function tokens(text){return (normalized(text).match(/[a-z0-9]+/g)??[]).map(w=>Object.hasOwn(synonyms,w)?synonyms[w]:w.length>4&&w.endsWith('s')&&!w.endsWith('ss')?w.slice(0,-1):w).filter(w=>!common.has(w));}
const docs=new Map(),posting=new Map();
for(const card of Object.values(evidence)){
 const phrases=[...card.aliases,card.question].map(tokens).filter(p=>p.length>1);
 const weights=new Map();
 for(const [text,weight] of [[card.fact,0.25],[card.question,1.7],...card.aliases.map(p=>[p,2.2])])for(const token of new Set(tokens(text)))weights.set(token,Math.max(weight,weights.get(token)??0));
 docs.set(card.id,{card,phrases,weights});
 for(const [token,w] of weights){if(!posting.has(token))posting.set(token,[]);posting.get(token).push([card.id,w]);}
}
const categories=new Set(['fitness','nutrition','skincare','sleep','overall']);
const once=x=>[...new Set(x)];
export function searchEvidence(bot,query,now=Date.now()){
 if(!categories.has(bot)||typeof query!=='string'||query.length>900)return [];
 const ordered=tokens(query).slice(0,26),q=new Set(ordered);if(!q.size)return [];
 const scored=new Map();
 for(const token of q){
  const list=posting.get(token);if(!list)continue;
  const idf=0.6+Math.log((docs.size+1)/(2+list.length));
  for(const [id,w] of list){
   const {card}=docs.get(id);if((bot!=='overall'&&card.bot!==bot)||!isCurrent(now,card.reviewed))continue;
   const row=scored.get(id)??{card,score:0,hits:[]};row.score+=idf*w;if(w>=1.7)row.hits.push(token);scored.set(id,row);
  }
 }
 const results=[];
 for(const [id,row] of scored){
  const {phrases}=docs.get(id);let match=0;
  for(const p of phrases){const unique=once(p);if(unique.length>=2&&unique.every(w=>q.has(w)))match=Math.max(match,unique.length);}
  // A named concept can stand alone. Buried single terms in an otherwise unmatched question cannot.
  const coverage=row.hits.length/q.size;
  if(!row.hits.length||(!match&&row.hits.length===1&&coverage<0.55)||(!match&&coverage<0.34))continue;
  row.score+=2.8*Math.min(4,match)+2.1*coverage;
  results.push({...row,match,coverage});
 }
 return results.sort((a,b)=>b.score-a.score||a.card.id.localeCompare(b.card.id));
}
