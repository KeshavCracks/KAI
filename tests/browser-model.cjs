const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const {launch}=await import('../server/index.mjs');const {config}=await import('../server/knowledge.mjs');
 const seen=[];let fail=false;let now=Date.parse('2026-12-04T18:00:00Z');
 const app=await launch({port:0,settings:config({KAI_AI:'ollama'}),clock:()=>now,fetcher:async(url,init)=>{seen.push({url,body:JSON.parse(init.body)});return fail?new Response(null,{status:503}):Response.json({done:true,done_reason:'stop',message:{content:'Weekly sets per muscle matter more than looking at one workout in isolation.'}});}});
 const b=await chromium.launch();try{
  const p=await b.newPage({viewport:{width:390,height:844}}),errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(6500);
  await p.goto('http://127.0.0.1:'+app.address().port+'/index.html#fitness');const button=name=>p.getByRole('button',{name,exact:true}),chat=p.locator('.kai-chat');
  for(const [i,v] of ['maintain','some',null,null,'3','gym','no'].entries()){if(v)await p.locator(`.fd [name=answer][value="${v}"]`).check();await button(i===6?'Open my dashboard':v?'Continue':'Skip for now').click();}
  await button('Jump to direct chat').click();const send=async s=>{await p.locator('#chat-message').fill(s);await button('Send message').click();};
  await send('How does training volume work? My private note is XYZ.');await chat.getByText(/Weekly sets per muscle matter/).waitFor();await chat.getByText(/Local model · reviewed public evidence/).waitFor();
  assert(!JSON.stringify(seen).includes('XYZ'));assert.equal(seen.length,1);
  assert(await chat.getByRole('link',{name:/ACSM resistance training/}).isVisible());
  fail=true;now+=5000;await send('What is training frequency?');await chat.getByText(/Frequency is how often you train/).waitFor();assert.equal(seen.length,2);
  await p.evaluate(()=>location.hash='nutrition');await p.locator('.thread[data-character=nutrition]').waitFor();const coach=p.locator('[data-coach]');await coach.locator('[name=phase]').selectOption('maintain');await coach.locator('[name=mode]').selectOption('track');for(let i=0;i<3;i++)await button('Continue').click();await button('Open my food log').click();await button('Jump to direct chat').click();
  await send('Protein in 150 g cooked rajma?');await chat.getByText(/Protein: 13 g/).waitFor();assert.equal(seen.length,2);assert.deepEqual(errors,[]);
 }finally{await b.close();app.close();}
 console.log('Browser with local server: optional model, source links, private text isolation, failure fallback and no-model food lookup passed.');
})().catch(e=>{console.error(e);process.exit(1);});
