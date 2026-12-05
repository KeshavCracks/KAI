import {localRecords,readSetup,writeSetup} from './account-storage.js?v=4';
export const keyForDate=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
export const fromDay=day=>new Date(`${day}T12:00:00`);
export function offset(day,n){const d=fromDay(day);d.setDate(d.getDate()+n);return keyForDate(d);}
export const dayName=(day,options={weekday:'long',month:'long',day:'numeric'})=>fromDay(day).toLocaleDateString('en-IN',options);
export function localState(key,fresh,setup=null){
 const prefs=setup?readSetup(setup.board):null;
 let state={...fresh(),...Object.fromEntries((setup?.fields??[]).filter(field=>prefs&&Object.hasOwn(prefs,field)).map(field=>[field,prefs[field]]))};try{const parsed=JSON.parse(localRecords.getItem(key));if(parsed?.keep===true)state={...state,...parsed};}catch{}
 return {get value(){return state},saveSetup(){return setup?writeSetup(setup.board,Object.fromEntries(setup.fields.map(field=>[field,state[field]]))):false;},save(){try{if(state.keep)localRecords.setItem(key,JSON.stringify(state));else localRecords.removeItem(key);return true;}catch{state.keep=false;return false;}},reset(){state=fresh();if(setup)writeSetup(setup.board,null);return this.save();}};
}
export const sleepData=localState('kai-sleep-plan-v1',()=>({plan:null,entries:{},keep:false,fitness:false}),{board:'sleep',fields:['plan','fitness']});
export function sharedSleep(day){return sleepData.value.fitness?sleepData.value.entries[day]??null:null;}
export const durationText=m=>`${Math.floor(m/60)}h ${String(m%60).padStart(2,'0')}m`;
export const elapsed=(start,end)=>(new Date(end)-new Date(start))/60000;
