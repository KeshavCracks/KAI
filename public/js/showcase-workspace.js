import {contextEnabled,contextRevision,toggleBoardContext,contextCopy,getBoardContext} from './conversation-context.mjs?v=1';
import {canInterpret,chatQuestionOK,chatContextOK} from './groq-intent.mjs?v=3';
import {intentAvailable,intentConsent,askIntent,intentReply,intentFailure,conversationAvailable,askConversation} from './groq-intent-ui.mjs?v=3';
import {sleepLossIntent,sleepLossReply,continueSleepLoss} from './sleep-intent.mjs?v=1';
import {specialties,sample,starter,route,revisePlan} from './workspace-planner.mjs?v=6';
import {authFetch,logoutOwner} from './owner-session.mjs?v=1';
import {reviewSavedWorkoutForWorkspace,followSavedWorkoutForWorkspace} from './direct-chat.js?v=32';
const inShell=document.documentElement.dataset.kaiUnified==='on';
const tools=inShell?await import('./workspace-tools.mjs?v=15'):null;
const provider=document.documentElement.dataset.kaiKnowledge;
const model=provider==='groq'||provider==='ollama';
const glyphs={chat:'<path d="M20 11.5a7.8 7.8 0 0 1-8 7.5c-1.2 0-2.3-.2-3.3-.7L4 20l1.4-4a7.1 7.1 0 0 1-1.4-4.5A7.8 7.8 0 0 1 12 4a7.8 7.8 0 0 1 8 7.5Z"/>',agents:'<path d="M7 21v-4H3v-4h4V8h5a2.4 2.4 0 1 1 4 0h4v5h-2a2 2 0 0 0 0 4h2v4Z"/>',tasks:'<path d="M5 4h14v12l-4 4H5zm3 5h8m-8 4h8m-2 7v-5h5"/>',knowledge:'<path d="M12 5c-2-3-6-2-6 1a3 3 0 0 0-2 5 3 3 0 0 0 2 5c0 4 4 5 6 2m0-13c2-3 6-2 6 1a3 3 0 0 1 2 5 3 3 0 0 1-2 5c0 4-4 5-6 2V5M8 8l1 2m6 2 2 2m-10 0 2-1"/>',layout:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',dots:'<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="2.8"/>',down:'<path d="m6 9 6 6 6-6"/>',menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',plus:'<path d="M12 5v14M5 12h14"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',arrow:'<path d="M12 19V5m-6 6 6-6 6 6"/>',user:'<circle cx="12" cy="8.6" r="3.3"/><path d="M5.6 19a6.5 6.5 0 0 1 12.8 0"/>',target:'<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><path d="m12 12 8-8"/>',bars:'<path d="M4 20V11h4v9m2 0V8h4v12m2 0V4h4v16M2 20h20"/>',check:'<path d="m5 12 4 4L19 6"/>'};
const svg=k=>`<svg class="svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[k]??glyphs.chat}</svg>`;
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const frame=$('.workspace'),messages=$('#messages'),compose=$('#compose'),field=$('#prompt'), dialog=$('#dialog');
if(conversationAvailable){const note=document.createElement('button');note.type='button';note.className='working';note.dataset.action='groq-context';note.title=contextCopy;note.style.cssText='text-align:left;display:block;border:0;background:transparent;padding:4px;cursor:pointer';const update=()=>{note.textContent=`Groq · Board context ${contextEnabled()?'on':'off'}`;note.setAttribute('aria-pressed',String(contextEnabled()));};update();document.addEventListener('kai:groq-context',update);compose.insertAdjacentElement('beforebegin',note);}
const shared=[sample,'Help me plan quick vegetarian meals for busy days.','Help me make a wind-down plan around late work nights.'];
const hashBot=location.hash.slice(1);
let sequence=0,active='sample-0',pane=inShell&&Object.hasOwn(specialties,hashBot)?'tools':'chats',bot=pane==='tools'?hashBot:'overall',showAll=false;
let mounted=null, toolView=new URLSearchParams(location.search).get('chat')==='1'?'chat':'tools';
const chats=shared.map((q,i)=>({id:'sample-'+i,title:starter[i],sample:true,items:[{kind:'you',text:q},{kind:'result',data:route(q)}],itemsReady:true}));
function get(){return chats.find(c=>c.id===active)}
function avatar(key){return `<span class="avatar"><img src="/assets/bots/${specialties[key].art}-avatar.webp" alt="" width="48" height="48"></span>`}
function nav(){const list=showAll?chats.slice().reverse():[...chats.slice(3).reverse(),...chats.slice(0,3)].slice(0,3);$('#recent').innerHTML=list.map(x=>`<button data-chat="${x.id}" ${x.id===active?'aria-current="true"':''}>${svg('chat')}<span>${esc(x.title)}</span>${x.sample?'<small class="sample-key">Example</small>':''}</button>`).join('');$('#view-all').textContent=showAll?'Show fewer':'View all';for(const e of document.querySelectorAll('[data-pane]')){if(e.dataset.pane===(pane==='tools'?'agents':pane)&&e.closest('.nav'))e.setAttribute('aria-current','page');else e.removeAttribute('aria-current');}}
function title(){const c=get();$('#title').textContent=pane==='chats'?(active.startsWith('sample-')&&active==='sample-0'?'New chat':c?.title||'New chat'):pane==='tools'?specialties[bot].name:pane[0].toUpperCase()+pane.slice(1);$('#plan-title').textContent=c?.items.length?c.title:'Workspace';}
const planOf=()=>get()?.items.findLast(i=>i.kind==='result'&&!i.data.invalidPlan&&!i.data.sleepConcern&&!i.data.intentOnly&&!i.data.conversationOnly)?.data.parts||[];
function historyView(){return `<div class="pane"><h2>Recent chats</h2><p>New chats are kept in this tab. Example chats are labelled.</p><div class="cards">${chats.slice().reverse().map(c=>`<button data-chat="${c.id}">${svg('chat')}<span>${esc(c.title)}</span></button>`).join('')}</div></div>`;}
function setExpanded(){$('.mobile-menu').setAttribute('aria-expanded',String(innerWidth<=640?frame.classList.contains('mobile-nav'):!frame.classList.contains('nav-off')));const mobile=innerWidth<=950;const menu=$('.team-trigger');menu.setAttribute('aria-expanded',String(mobile?frame.classList.contains('mobile-team'):!frame.classList.contains('team-off')));}
function side(){const parts=planOf();const isBusy=get()?.busy;$('#team-flow').innerHTML=`<section aria-label="Specialists"><div class="group-head"><h2>Team</h2><span class="count">${parts.length} specialist${parts.length===1?'':'s'}</span></div>${parts.length?parts.map(x=>`<div class="person">${avatar(x.key)}<div>${specialties[x.key].name}<small>${specialties[x.key].work}</small></div><i class="signal ${isBusy?'loading':''}" aria-hidden="true"></i></div>`).join(''):'<p class="empty">Specialists appear here when you make a plan.</p>'}</section><section class="plan-box" aria-label="Your plan"><h2>Your plan</h2>${parts.length?`<div class="deliverables">${parts.map((x,i)=>`<details class="deliverable"><summary>${svg(x.icon)}<span>${esc(x.title)}</span>${svg('down')}</summary><p>${esc(x.detail)}</p></details>`).join('')}</div>`:'<p class="empty">No plan for this chat yet.</p>'}</section>`;}
function resultMarkup(item,index){const d=item.data,parts=d.parts,c=get();return `<div class="msg">${avatar('overall')}<div class="bubble">${d.text.split('\n\n').map(t=>`<p>${esc(t)}</p>`).join('')}${c?.intentOffer?.item===item&&!c?.intentPending?'<button type="button" class="pill" data-action="interpret">Ask Groq to interpret this</button>':''}${c?.intentPending?.item===item?'<p class="working" role="status">Checking intent with Groq…</p>':''}${item.waiting?'<div class="working"><span class="spinner" aria-hidden="true"></span> Checking reviewed sources…</div>':''}${d.generated?`<small class="working">${provider==='ollama'?'Local model · reviewed public evidence':'Groq · Reviewed evidence'}</small>`:''}${d.conversationOnly&&!item.waiting?'<small class="working">Groq conversation</small>':''}${d.notice?`<small class="working">${esc(d.notice)}</small>`:''}${d.followup?`<div class="flex-pills"><button class="pill" data-prompt="What should I do next?">What should I do next?</button><button class="pill" data-prompt="Only this session">Only this session</button></div>`:''}${d.knowledgePlan?.depth==='brief'&&model&&!item.waiting?`<button class="pill" data-action="more" data-message="${index}">More detail</button>`:''}${(d.sources||[]).map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)} ↗</a>`).join(' ')}${d.handoff&&inShell?`<button type="button" class="pill" data-agent="${esc(d.handoff)}">Open ${esc(specialties[d.handoff].name)} chat</button>`:''}${d.tool?`<p>${inShell?'<button type="button" class="pill" data-tools="fitness">Open Fitness tools</button>':`<a href="/tools.html#${d.tool}">Open Fitness tools ↗</a>`}</p>`:''}${parts.length?`<div class="working">${item.ready?svg('check'):'<span class="spinner" aria-hidden="true"></span>'}${item.ready?'Plan ready':'Putting your plan together…'}</div>`:''}</div></div>${parts.length?`<div class="workers">${parts.map(x=>`<div class="worker">${avatar(x.key)}<div class="worker-text">${specialties[x.key].name}<small>${specialties[x.key].work}</small></div></div>`).join('')}</div><div class="msg">${avatar('overall')}<div class="bubble"><p>${item.ready?'Your starting plan':'Specialists checking in…'}</p>${item.ready?parts.map(x=>`<p><strong>${esc(x.title)}:</strong> ${esc(x.detail)}</p>`).join(''):`<div class="progress">${parts.map(x=>`<div><span>${specialties[x.key].name}</span><span class="track"><i></i></span><small>Drafting</small></div>`).join('')}</div>`}</div></div>`:''}`;}
chats.forEach(c=>c.items[1].ready=true);
function render(jump=false){nav();title();side();setExpanded();$('#entry').hidden=pane!=='chats';let c=get();
 if(pane==='tools'){messages.setAttribute('role','region');messages.setAttribute('aria-live','off');messages.setAttribute('aria-label','Specialist workspace');if(mounted!==bot){tools.mountTools(messages,bot,toolView,view=>{toolView=view;writeLocation(bot,view,true);});messages.scrollTop=0;mounted=bot;}return;}
 if(mounted){tools.leaveTools();mounted=null;}messages.classList.remove('specialist-chat');messages.setAttribute('role',pane==='chats'?'log':'region');messages.setAttribute('aria-live',pane==='chats'?'polite':'off');messages.setAttribute('aria-label',pane==='chats'?'Conversation':'Workspace content');
 if(pane==='agents')messages.innerHTML=`<section class="pane"><h2>Choose a specialist</h2><p>${inShell?'Open specialist tools or start a chat without leaving your workspace.':'Chat in this layout, or open the existing working dashboard.'}</p><div class="cards">${Object.entries(specialties).map(([k,x])=>`<button data-agent="${k}">${avatar(k)}<span>${x.name}<small>Open chat</small></span></button>${inShell?`<button data-tools="${k}">${svg('layout')}<span>Open ${x.name} tools</span></button>`:`<a href="/tools.html#${k}" >${svg('layout')}<span>Open ${x.name} tools ↗</span></a>`}`).join('')}</div></section>`;
 else if(pane==='tasks')messages.innerHTML=`<section class="pane"><h2>Your plan</h2><p>Suggestions from the current conversation. Nothing is scheduled automatically.</p><div class="cards">${planOf().map(x=>`<button data-action="team">${svg(x.icon)}<span>${esc(x.title)}<small>${esc(x.detail)}</small></span></button>`).join('')||'<p>Start a chat to create a local plan.</p>'}</div></section>`;
 else if(pane==='history')messages.innerHTML=historyView();
 else if(pane==='knowledge')messages.innerHTML=`<section class="pane"><h2>Knowledge</h2><p>KAI uses reviewed reference notes for matched questions. With Groq, it sends only selected public evidence. Saved workout reviews in this chat stay on this device.</p><div class="cards">${[['USDA FoodData Central','https://fdc.nal.usda.gov/'],['CDC physical activity basics','https://www.cdc.gov/physical-activity-basics/'],['NIH healthy sleep habits','https://www.nhlbi.nih.gov/health/sleep-deprivation/healthy-sleep-habits'],['AAD skin care basics','https://www.aad.org/public/everyday-care/skin-care-basics']].map(([n,u])=>`<a href="${u}" target="_blank" rel="noopener noreferrer">${svg('knowledge')} ${n} ↗</a>`).join('')}</div></section>`;
 else if(c?.items.length)messages.innerHTML=c.items.map((i,index)=>i.kind==='you'?`<div class="msg from-you"><div class="bubble">${esc(i.text)}</div><span class="avatar user">${svg('user')}</span></div>`:resultMarkup(i,index)).join('');
 else messages.innerHTML=`<section class="pane"><h2>${bot==='overall'?'What’s on your mind?':`Talk to ${specialties[bot].name}`}</h2><p>Tell KAI one thing you’d like to work on.</p>${(bot==='overall'?[sample,shared[1],'Protein in 150 g cooked rajma?']:bot==='fitness'?['Was my last workout enough?','Help me plan two at-home sessions']:bot==='nutrition'?['Protein in 150 g cooked rajma?',shared[1]]:bot==='sleep'?[shared[2]]:['Help me build a simple skincare routine']).map(v=>`<button class="pill" data-prompt="${esc(v)}">${esc(v)}</button>`).join('')}</section>`;
 messages.scrollTop=jump?messages.scrollHeight:0;$('.send').disabled=Boolean(c?.busy&&!c?.groqWait);
}
function create(key='overall'){if(pane==='tools')writeLocation(null,'tools');bot=key;active=`local-${++sequence}`;chats.push({id:active,title:key==='overall'?'New chat':specialties[key].name,items:[],bot:key});pane='chats';render();field.value='';field.focus();}
async function submitChat(text){
 text=text.trim();if(!conversationAvailable||!text){if(text)ask(text);return;}
 let c=get();if(!c)return;
 const safety=sleepLossIntent(text)||continueSleepLoss(c.sleepConcern,text);
 if(safety){if(c.groqWait){c.groqWait=null;c.busy=false;c.items=c.items.filter(i=>!i.waiting||!i.data.conversationOnly);}c.groqHistory=[];ask(text);return;}
 if(c.busy)return;
 if(!chatQuestionOK(text)){c.items.push({kind:'result',ready:true,data:{text:'This message wasn’t sent. Shorten it or remove sensitive details. For an urgent health or safety concern, seek immediate help.',parts:[],intentOnly:true}});render(true);return;}
 const revision=contextRevision(),prior=c.groqContextRev===revision?(c.groqHistory??[]).slice(-4):[],history=chatContextOK(prior)?prior:[];
 if(active.startsWith('sample-')){active=`local-${++sequence}`;chats.push(c={id:active,title:text.slice(0,38),items:[],bot:'overall'});}
 if(!c.items.length)c.title=text.slice(0,38);
 const item={kind:'result',waiting:true,ready:true,data:{text:'',parts:[],conversationOnly:true}};
 c.groqWait=item;c.sleepConcern=null;c.busy=true;c.items.push({kind:'you',text},item);if(c.items.length>100)c.items.splice(0,2);field.value='';render(true);
 try{const out=await askConversation(c.bot||bot,text,history,getBoardContext(c.bot||bot,text,history));if(c.groqWait!==item)return;
  Object.assign(item.data,{text:out.answer,sources:out.sources});c.groqContextRev=revision;c.groqHistory=[...history,{role:'user',text},{role:'assistant',text:out.answer}].slice(-4);
 }catch(e){if(c.groqWait===item)item.data.text=intentFailure(e).replace('interpretation','conversation');}
 finally{if(c.groqWait===item){c.groqWait=null;c.busy=false;item.waiting=false;if(c===get())render(true);}}
}
function ask(text){if(!text.trim()||get()?.busy)return;let c=get();if(active.startsWith('sample-')){active=`local-${++sequence}`;chats.push(c={id:active,title:text.slice(0,38),items:[...c.items],bot:'overall'});}if(!c.items.length)c.title=text.slice(0,38);c.intentOffer=null;c.intentPending=null;const concern=sleepLossIntent(text)||continueSleepLoss(c.sleepConcern,text);const revision=concern?null:revisePlan(c.planInput,text);const data=concern?{text:sleepLossReply(concern),parts:[],sleepConcern:concern}:revision?route(revision.request,c.bot||bot,revision.patch):route(text,c.bot||bot);c.sleepConcern=data.sleepConcern??null;if(revision&&!data.invalidPlan)c.planInput=revision;else if(data.parts.length)c.planInput={request:text};
 if(!data.sleepConcern&&!data.tool&&c.followup){const follow=followSavedWorkoutForWorkspace(c.followup,text);c.followup=null;if(follow){data.text=follow;data.parts=[];delete data.sources;delete data.knowledgePlan;delete data.needsClarification;}}
 if(data.tool==='fitness'){const reply=reviewSavedWorkoutForWorkspace(text);data.text=reply.text||data.text;c.followup=reply.followup;data.followup=Boolean(c.followup);}
 const runModel=model&&Boolean(data.knowledgePlan);const i={kind:'result',data,ready:!data.parts.length,waiting:runModel};
 if(!conversationAvailable&&intentAvailable&&data.needsClarification&&canInterpret(text))c.intentOffer={text,item:i,agent:c.bot||bot};
 c.items.push({kind:'you',text},i);if(c.items.length>100)c.items.splice(0,2);c.busy=Boolean(data.parts.length||runModel);field.value='';render(true);
 if(runModel)void askModel(c,i);else if(c.busy)setTimeout(()=>{i.ready=true;c.busy=false;if(active===c.id)render(true);},matchMedia('(prefers-reduced-motion: reduce)').matches?80:800);}
async function interpretInPlanner(){
 const c=get(),offer=c?.intentOffer;
 if(!offer||c.intentPending||!await intentConsent(offer.text)||c!==get()||c.intentOffer!==offer)return;
 c.intentOffer=null;c.intentPending=offer;render(true);let text;
 try{text=intentReply(await askIntent(offer.agent,offer.text));}catch(e){text=intentFailure(e);}
 if(c.intentPending!==offer)return;
 c.intentPending=null;c.items.push({kind:'result',ready:true,data:{text,parts:[],intentOnly:true}});
 if(c===get())render(true);
}
async function askModel(c,item){const d=item.data;d.reviewedText??=d.text;try{
 const res=await authFetch('/api/knowledge',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d.knowledgePlan),signal:AbortSignal.timeout(42000)});
 const out=await res.json();if(!res.ok||typeof out.text!=='string'||!out.text.trim())throw Error();d.text=out.text;d.generated=true;
 }catch{d.notice='Model unavailable or limited. Showing reviewed notes.';}finally{item.waiting=false;c.busy=false;if(active===c.id)render(true);}
}
async function signOut(){const btn=$('[data-action="logout"]');btn.disabled=true;try{if(!(await logoutOwner()).ok)throw Error();location.replace('/sign-in.html');}catch{btn.disabled=false;$('#signout-status').textContent='Could not sign out. Try again.';}}

const viewMenu=$('#view-menu');
$('#view-options').innerHTML='<button data-pane="chats">Chats</button><button data-pane="agents">All specialists</button>'+(inShell?Object.entries(specialties).map(([key,role])=>`<button data-tools="${key}">${esc(role.name)} tools</button>`).join(''):'');
function writeLocation(key,view='tools',replace=false){
 if(!inShell)return;
 const u=new URL(location.href);u.hash=key||'';
 if(key&&view==='chat')u.searchParams.set('chat','1');else u.searchParams.delete('chat');
 const state={kai:true,key,view};
 if(replace||u.href===location.href)history.replaceState(state,'',u);else history.pushState(state,'',u);
}
function openTools(key,view='tools',update=true){
 if(update)writeLocation(key,view);
 bot=key;toolView=view;pane='tools';mounted=null;frame.classList.remove('mobile-nav','mobile-team');if(dialog.open)dialog.close();render();const title=$('#title');title.tabIndex=-1;title.focus({preventScroll:true});
}
if(inShell){
 writeLocation(pane==='tools'?bot:null,toolView,true);
 const fromLocation=()=>{const key=location.hash.slice(1),state=history.state;
  if(Object.hasOwn(specialties,key)){const view=state?.kai&&state.key===key?state.view:'tools';if(!state?.kai||state.key!==key)writeLocation(key,view,true);if(pane!=='tools'||bot!==key||toolView!==view)openTools(key,view,false);}
  else if(pane==='tools'){pane='chats';bot=get()?.bot||'overall';render();}
 };
 addEventListener('popstate',fromLocation);addEventListener('hashchange',fromLocation);
}

compose.addEventListener('submit',e=>{e.preventDefault();void submitChat(field.value.trim());});
for(const e of document.querySelectorAll('[data-icon]')){if(e.matches('.nav button'))e.insertAdjacentHTML('afterbegin',svg(e.dataset.icon));else if(e.matches('button,.avatar,.head-tick'))e.innerHTML=svg(e.dataset.icon);}
document.addEventListener('click',e=>{if(viewMenu.open&&!viewMenu.contains(e.target))viewMenu.open=false;const el=e.target.closest('button');if(!el)return;
 if(el.closest('#view-options'))viewMenu.open=false;
 if(inShell&&e.composedPath().some(n=>n.classList?.contains('workspace-tools'))){if(Object.hasOwn(specialties,el.dataset.bot))openTools(el.dataset.bot);return;}
 if(inShell&&Object.hasOwn(specialties,el.dataset.tools)){openTools(el.dataset.tools);return;}
 if(el.dataset.pane){if(pane==='tools')writeLocation(null,'tools');pane=el.dataset.pane;frame.classList.remove('mobile-nav');render();return;}
 if(el.dataset.chat){if(!chats.some(c=>c.id===el.dataset.chat))return;if(pane==='tools')writeLocation(null,'tools');active=el.dataset.chat;bot=get().bot||'overall';pane='chats';frame.classList.remove('mobile-nav');render();return;}
 if(el.dataset.agent){if(inShell)openTools(el.dataset.agent,'chat');else create(el.dataset.agent);return;}if(el.dataset.prompt){void submitChat(el.dataset.prompt);return;}
 switch(el.dataset.action){case 'sidebar':frame.classList.toggle(innerWidth<=640?'mobile-nav':'nav-off');if(frame.classList.contains('mobile-nav'))frame.classList.remove('mobile-team');setExpanded();break;case 'team':frame.classList.toggle(innerWidth<=950?'mobile-team':'team-off');if(frame.classList.contains('mobile-team'))frame.classList.remove('mobile-nav');setExpanded();break;case 'new':create();break;case 'history':if(innerWidth<=640){if(pane==='tools')writeLocation(null,'tools');pane='history';frame.classList.remove('mobile-nav');render();}else{showAll=!showAll;nav();}break;case 'more':{const c=get(),row=c?.items[Number(el.dataset.message)];if(!c||row?.data?.knowledgePlan?.depth!=='brief'||c.busy||!model)break;const item={kind:'result',data:{...row.data,knowledgePlan:{...row.data.knowledgePlan,depth:'detail'},text:row.data.reviewedText||row.data.text,generated:false,notice:null},ready:true,waiting:true};c.items.push(item);c.busy=true;render(true);void askModel(c,item);break;}
 case 'interpret':void interpretInPlanner();break;
 case 'logout':void signOut();break;
 case 'groq-context':toggleBoardContext();return;
 case 'info':$('#dialog-title').textContent='Workspace settings';$('#dialog-content').innerHTML=inShell?'<p>Tools and specialist chats open in this workspace.</p><div class="cards"><button data-tools="overall">Open workspace tools</button><button data-action="logout">Sign out</button></div><p id="signout-status" role="status"></p>':'<p>Example chats are illustrative. Weekly plans are assembled from your request using local rules, not background agents.</p><p>New chats and plans stay in this tab. From Agents, open the specialist dashboards for your logs, settings and private fitness memory.</p><div class="cards"><a href="/tools.html#overall">Open dashboard settings ↗</a><button data-action="logout">Sign out</button></div><p id="signout-status" role="status"></p>';dialog.showModal();break;}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(viewMenu.open){viewMenu.open=false;viewMenu.querySelector('summary').focus();}frame.classList.remove('mobile-nav','mobile-team');setExpanded();}});window.addEventListener('resize',setExpanded);render();
