import {mountCoach} from './coach.js?v=16';
import {mountNutrition} from './nutrition.js?v=3';
import {mountFitnessDashboard} from './fitness-dashboard.js?v=16';
import {mountDaily} from './daily.js?v=13';
import {mountSkincare} from './skincare.js?v=3';
import {directMarkup,composeMarkup,mountDirectChat} from './direct-chat.js?v=32';
import {specialties} from './workspace-planner.mjs?v=6';

const styles=['fitness.css?v=2','nutrition.css?v=2','studio.css?v=1','coach.css?v=2','fitness-dashboard.css?v=3','daily.css?v=1','nutrition-dashboard.css?v=2','workspace-tool-theme.css?v=3'];
for(const file of styles){const link=document.createElement('link');link.rel='stylesheet';link.href='/'+file;document.head.append(link);}
let life;
export function leaveTools(){life?.abort();life=null;}
export function mountTools(host,key,view,onView){
 leaveTools();life=new AbortController();
 const bot={name:specialties[key].name,id:key};
 const panel=document.createElement('section');panel.className='workspace-tools';panel.classList.toggle('is-chat',view==='chat');host.classList.toggle('specialist-chat',view==='chat');panel.setAttribute('aria-label',`${bot.name} ${view==='chat'?'chat':'tools'}`);
 panel.innerHTML=`<div class="tool-view"><button type="button" data-tool-switch="tools" aria-pressed="${view==='tools'}">Tools</button><button type="button" data-tool-switch="chat" aria-pressed="${view==='chat'}">Specialist chat</button></div><div class="tool-panel" ${view==='chat'?'hidden':''}></div><div class="tool-chat" ${view==='tools'?'hidden':''}>${directMarkup(bot)}${composeMarkup(bot)}</div>`;
 host.replaceChildren(panel);
 const tool=panel.querySelector('.tool-panel');
 if(key==='fitness'){
  tool.innerHTML='<section class="fd" aria-label="Fitness tools" data-fitness-dashboard></section>';
  const root=tool.firstElementChild;root.kaiSignal=life.signal;mountFitnessDashboard(root);
 }else if(key==='nutrition'){
  tool.innerHTML='<section class="coach-studio" data-coach="nutrition" aria-label="Nutrition tools"></section><section data-profile-setup="nutrition" hidden></section><section class="nut-studio" aria-label="Nutrition studio" data-nutrition-demo hidden></section>';
  const root=tool.firstElementChild;root.kaiSignal=life.signal;mountCoach(root,tool.children[1],tool.children[2],key,mountNutrition);
 }else{
  tool.innerHTML=`<section class="daily" data-daily="${key}" aria-label="${bot.name} tools"></section>${key==='skincare'?'<section data-skin-demo aria-label="Skincare studio" hidden></section>':''}`;
  const demo=tool.querySelector('[data-skin-demo]');mountSkincare(demo);tool.firstElementChild.kaiSignal=life.signal;mountDaily(tool.firstElementChild,demo);
 }
 const refreshChat=mountDirectChat(panel.querySelector('.kai-chat'),panel.querySelector('[data-chat-compose]'),key);
 const switchView=(showChat,report=true)=>{panel.setAttribute('aria-label',`${bot.name} ${showChat?'chat':'tools'}`);if(report)onView?.(showChat?'chat':'tools');panel.classList.toggle('is-chat',showChat);host.classList.toggle('specialist-chat',showChat);host.scrollTop=0;tool.hidden=showChat;panel.querySelector('.tool-chat').hidden=!showChat;for(const x of panel.querySelectorAll('[data-tool-switch]'))x.setAttribute('aria-pressed',String(x.dataset.toolSwitch===(showChat?'chat':'tools')));if(showChat){refreshChat?.();const thread=panel.querySelector('.kai-chat');requestAnimationFrame(()=>thread.scrollTop=thread.scrollHeight);}};
 panel.querySelector('.tool-view').addEventListener('click',e=>{const b=e.target.closest('[data-tool-switch]');if(b)switchView(b.dataset.toolSwitch==='chat');});
 panel.addEventListener('kai:edit-saved-workout',()=>switchView(true));
 panel.addEventListener('kai:review-saved-workout',()=>switchView(true));
 if(view==='chat')switchView(true,false);
}
