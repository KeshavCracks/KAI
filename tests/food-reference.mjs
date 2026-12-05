import assert from 'node:assert/strict';
import {queryFoodReference as q} from '../public/js/food-reference-query.mjs';
import {foodReferenceMeta as meta,foodReferences as rows} from '../public/js/usda-food-reference.mjs';
assert.equal(rows.length,63);assert.equal(new Set(rows.map(r=>r[0])).size,63);assert.equal(meta.basis,100);
for(const row of rows){assert.equal(row[5].length,6);for(const x of row[5].slice(0,4))assert(Number.isFinite(x)&&x>=0);assert.match(row[6],/[a-z]/i);}
const scenarios=[
 ['Protein in 150 g cooked rajma?',175194,/Protein: 13 g/],
 ['Macros for 100 g dry white rice',169756,/Energy: 365 kcal/],
 ['Calories in cooked white rice',169757,/Energy: 130 kcal/],
 ['How much fibre is in banana?',173944,/Fibre: 2.6 g/],
 ['Calories in 0.125 kg hard-boiled eggs?',173424,/125 g/],
 ['Calories in 100 g brown rice?',null,/dry or cooked/],
 ['Calories in 2 eggs?',null,/grams/],
 ['Energy in 200 ml whole milk?',null,/grams/],
 ['Calories in 1 cup cooked rice?',null,/grams/],
 ['Energy in 5000 g banana?',null,/4,000/],
 ['Energy in 0 g banana?',null,/4,000/],
 ['Protein in 150 g raw chicken breast?',null,/don’t have an exact reference/],
 ['Protein in 150 g chicken breast?',null,/roasted/],
 ['Calories in 100 g biryani?',null,/don’t have an exact reference/],
 ['Energy in 100 g cooked masoor dal?',null,/don’t have an exact reference/],
 ['Sodium in 150 g salted roasted peanuts?',null,/don’t have an exact reference/],
 ['Calories in 100 g ripe plantain?',null,/don’t have an exact reference/],
 ['Calories in 100 g cooked white rice and lentils?',null,/don’t have an exact reference/],
 ['Calories in 100 g banana with peanut butter?',null,/don’t have an exact reference/],
 ['Calories in 100 g raw cooked spinach?',null,/before or after/],
 ['How do I read Nutrition Facts per serving?',undefined,null],
 ['I ate 150 g cooked rajma',undefined,null],
 ['Log 150 g cooked rajma',undefined,null]
];
for(const [input,id,re] of scenarios){const found=q(input);assert.equal(found?.id,id,input);if(re)assert.match(found.text,re,input);if(id)assert.match(found.text,/Nothing was logged/);}
console.log(`${rows.length} source-linked entries and ${scenarios.length} lookup, ambiguity and no-log fixtures passed.`);
