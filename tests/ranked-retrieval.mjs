import assert from 'node:assert/strict';
import {ragIntent} from '../public/js/rag-intent.mjs';
import {evidence} from '../public/js/evidence.mjs';
const now=Date.parse('2026-11-30T12:00:00Z');
const set={
 fitness:[['How does the talk test work for cardio?','talk-test'],['What is progressive overload?','progression'],['Do I need gym machines to get stronger?','equipment'],['Which lift should go first?','lift-order'],['How does training to failure affect results?','failure'],['What’s the difference between training volume and training frequency?','frequency+volume'],['How many weekly sets should I do for hypertrophy?','volume'],['What is the volume of a cylinder?',null],['What is the frequency of radio waves?',null]],
 nutrition:[['Are frozen vegetables a healthy option?','frozen-produce'],['Where does the USDA get branded food values?','branded-data'],['What are USDA Foundation Foods?','foundation-data'],['Can the database estimate nutrients in my homemade recipe?','recipe-data'],['What are good plant protein sources?','protein'],['Which foods naturally contain fibre?','fibre'],['How do I read a serving size on a label?','serving'],['How do I switch from saturated fats to unsaturated fats?','saturated-fat'],['How many calories are in my homemade biryani?',null],['How much sodium was in my lunch?',null],['What is the price of a protein powder?',null]],
 skincare:[['How do I test a new skincare product?','product-test'],['What does UVA and UVB protection mean?','spf-spectrum'],['What does waterproof sunscreen mean?','waterproof'],['When should I reapply sunscreen after swimming?','reapply'],['Why should I avoid popping pimples?','acne-picking'],['How often should I wash acne-prone skin?','acne-wash'],['How do I read the ingredient list?','cosmetic-label'],['How can I diagnose this rash?',null],['What is the chemical formula of zinc oxide?',null]],
 sleep:[['How does daylight affect the body clock?','body-clock'],['How long should a daytime nap be?','sleep-naps'],['Should I sleep in on weekends?','sleep-weekends'],['How late can I eat a heavy meal before bed?','sleep-meals'],['What do I put in a sleep diary?','sleep-diary'],['Does drinking coffee before bed make a difference?','caffeine'],['How many hours of sleep do adults need?','hours'],['Should I switch off screens before bed?','screen'],['What prescription treats insomnia?',null],['How should I fix my washing machine?',null]],
 overall:[['How do I pick a sunscreen?','sun'],['What is progressive overload?','progression'],['How long should a daytime nap be?','sleep-naps']]
};
let n=0;for(const [bot,cases] of Object.entries(set))for(const [question,want] of cases){const actual=ragIntent(bot,question,now);assert.equal(actual?.topics.join('+')??null,want,question);if(actual)assert(actual.topics.length<=2);n++;}
const ids=Object.keys(evidence);assert.equal(ids.length,45);for(const card of Object.values(evidence)){
 assert(/^([a-z]+-)*[a-z]+$/.test(card.id));assert(card.question.length<=180&&card.fact.length<=560&&card.caveat.length<=360);
 assert.equal(new URL(card.url).protocol,'https:');assert(card.aliases.length>=3);assert(card.reviewed);
}
assert.equal(ragIntent('fitness',set.fitness[0][0],Date.parse('2027-08-01')),null);
assert.equal(ragIntent('nutrition',set.fitness[0][0],now),null);
console.log(`${n} curated retrieval/abstention fixtures, category isolation, freshness, and ${ids.length} corpus shape/size checks passed.`);
