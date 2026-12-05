import assert from 'node:assert/strict';
import {test} from 'node:test';
import http from 'node:http';
import {launch} from '../server/index.mjs';
import {config,select} from '../server/knowledge.mjs';
const clock=()=>Date.parse('2026-12-04T17:00:00Z');
const plan={depth:'brief',mode:'answer',topics:['volume']};
const fake='gsk_'+'x'.repeat(24);
const app=async(t,s,fetcher,customClock=clock)=>{
 const server=await launch({settings:s,port:0,fetcher,clock:customClock});const host=`127.0.0.1:${server.address().port}`,origin='http://'+host;
 t.after(()=>server.close());
 return {origin,post:(plan,headers={})=>fetch(origin+'/api/knowledge',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...headers},body:JSON.stringify(plan)})};
};
test('no key: no provider access, safe local assets and origin enforcement',async t=>{
 const a=await app(t,config({}),()=>assert.fail('Provider called'));
 assert.doesNotMatch(await (await fetch(a.origin)).text(),/data-kai-knowledge/);
 for(const route of ['/.env','/.git/config','/server/index.mjs','/ai-lab.html','/%2e%2e/package.json','/sign-in.html','/api/knowledge/memory'])assert.equal((await fetch(a.origin+route)).status,404,route);
 assert.equal((await a.post(plan,{Origin:'https://other.example'})).status,403);
 assert.equal((await a.post(plan,{'Sec-Fetch-Site':'cross-site'})).status,403);
 assert.equal((await a.post(plan)).status,503);
 assert.equal(await new Promise((ok,err)=>http.get(a.origin,{headers:{Host:'other.example'}},r=>{r.resume();ok(r.statusCode);}).on('error',err)),403);
});
for(const mode of ['groq','ollama'])test(`${mode}: strict request, approved notes only, response checks and outage fallback`,async t=>{
 let calls=0,out='Review weekly sets per muscle, not just one workout.',fail=false,time=clock();
 const s=config({KAI_AI:mode,GROQ_API_KEY:fake});
 const a=await app(t,s,async(url,req)=>{
  calls++;assert.equal(url,mode==='groq'?'https://api.groq.com/openai/v1/chat/completions':'http://127.0.0.1:11434/api/chat');
  assert.equal(req.headers.Authorization,mode==='groq'?'Bearer '+fake:undefined);
  const payload=JSON.parse(req.body);assert.equal(payload.model,s.model);assert.equal(payload.messages.length,2);assert.match(payload.messages[1].content,/weekly resistance training volume/);assert.doesNotMatch(req.body,/My private text/);
  return fail?new Response('',{status:429}):mode==='groq'?Response.json({choices:[{finish_reason:'stop',message:{content:out}}]}):Response.json({done:true,done_reason:'stop',message:{content:out}});
 },()=>time);
 const html=await(await fetch(a.origin)).text();assert.match(html,new RegExp(`data-kai-knowledge="${mode}"`));assert(!html.includes(fake));
 assert.equal((await a.post({...plan,raw:'My private text'})).status,400);assert.equal((await a.post({...plan,mode:'review'})).status,400);
 assert.equal(calls,0);assert.equal((await a.post(plan)).status,200);assert.equal((await a.post(plan)).status,200);assert.equal(calls,1);
 const detail={...plan,depth:'detail'};assert.equal((await a.post(detail)).status,429);time+=4000;out='Do exactly 999 sets.';assert.equal((await a.post(detail)).status,502);
 time+=4000;fail=true;assert.equal((await a.post(detail)).status,429);assert.equal(calls,3);
});
test('stale evidence refuses to generate',()=>assert(!select(plan,Date.parse('2028-01-01'))));
