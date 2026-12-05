import assert from 'node:assert/strict';
import {test} from 'node:test';
import {launch} from '../server/index.mjs';
import {config} from '../server/knowledge.mjs';
const token='gsk_'+'z'.repeat(32);
test('bring your own Groq: direct chat, same origin, context opt-in, no secret in assets or reply', async t=>{
 for(const on of [false,true]){
  let attempts=0;const app=await launch({port:0,settings:config({KAI_AI:'groq',GROQ_API_KEY:token,KAI_GROQ_BOARD_CONTEXT:on?'on':'off'}),clock:()=>Date.parse('2026-12-01'),fetcher:async (url,opts)=>{
   attempts++;assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');assert.equal(opts.headers.Authorization,'Bearer '+token);assert(!opts.body.includes(token));
   const payload=JSON.parse(JSON.parse(opts.body).messages.at(-1).content);assert.equal(payload.current_message,'What did I eat yesterday?');assert.equal(payload.selected_board_facts.length,on?1:0);
   return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({answer:'Tell me what you had yesterday.',sources:[]})}}]});
  }});
  t.after(()=>new Promise(ok=>app.close(ok)));const origin=`http://127.0.0.1:${app.address().port}`;
  const base={agent:'nutrition',message:'What did I eat yesterday?',history:[],approved:true},send=(d,site=origin)=>fetch(origin+'/api/chat',{method:'POST',headers:{Origin:site,'Content-Type':'application/json'},body:JSON.stringify(d)});
  const html=await(await fetch(origin)).text();assert.match(html,/data-kai-groq-conversation="on"/);assert.equal(html.includes('data-kai-groq-board-context="on"'),on);assert(!html.includes(token));
  assert.equal((await fetch(origin+'/.env')).status,404);assert.equal((await send(base,'https://unrelated.example')).status,403);assert.equal((await send({...base,message:token})).status,400);
  const context=[{kind:'nutrition',detail:'100 g soy chunks'}];if(!on)assert.equal((await send({...base,context})).status,400);
  const response=await send(on?{...base,context}:base);assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'no-store');assert(!(await response.text()).includes(token));assert.equal(attempts,1);
 }
});
