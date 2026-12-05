const assert=require('node:assert/strict');
const {chromium}=require('playwright');
(async()=>{
 const b=await chromium.launch();try{
  const p=await b.newPage({viewport:{width:1280,height:820}}),network=[];p.setDefaultTimeout(6000);
  p.on('request',r=>{if(['fetch','xhr'].includes(r.resourceType()))network.push(r.url());});
  await p.goto((process.env.KAI_APP_URL||'http://127.0.0.1:4190/index.html')+'#fitness');
  const fit=p.locator('.fd'),chat=p.locator('.kai-chat'),button=name=>p.getByRole('button',{name,exact:true});
  const send=async text=>{await p.locator('#chat-message').fill(text);await button('Send message').click();};
  for(const [i,val] of ['gain','some',null,null,'3','gym','no'].entries()){if(val)await fit.locator(`[name=answer][value="${val}"]`).check();await button(i===6?'Open my dashboard':val?'Continue':'Skip for now').click();}
  await button('Jump to direct chat').click();await send('Is it good?');await chat.getByText(/don’t have a saved workout to review/).waitFor();
  await chat.getByRole('button',{name:'Yes, I trained',exact:true}).click();await send('i did chest and biceps');await send('i did 2 set of chest fly and 2 sets of bicep curls');
  await chat.getByRole('article',{name:'Workout draft'}).waitFor();await button('Save workout').click();
  await button('Review this workout').waitFor();await chat.getByRole('button',{name:'Yes, I trained',exact:true}).click();await button('Discard draft').click();
  await send('tell me more is this good/');
  const note=chat.getByText(/4 recorded sets/);await note.waitFor();assert.match(await note.innerText(),/Chest: 2, Biceps: 2/);assert.match(await note.innerText(),/not automatically too little/);assert.match(await note.innerText(),/For building muscle/);
  await send('No, I didn’t');await chat.getByText(/low recorded amount for a muscle-building goal/).waitFor();
  await button('Review this workout').click();await button('There was another session').click();await chat.getByText(/That other session matters/).waitFor();
  assert.equal(await chat.getByRole('article',{name:'Workout draft'}).count(),0);assert.equal(await fit.locator('.fd-lifts li').count(),2);assert.deepEqual(network,[]);
  console.log('Saved workout review works after discard, reports recorded volume without guessing, and sends nothing over the network.');
 }finally{await b.close();}
})().catch(e=>{console.error(e);process.exit(1);});
