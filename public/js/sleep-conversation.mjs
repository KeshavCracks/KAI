// Narrow on-device interpretation. Do not infer AM/PM, a missing wake date, or measured sleep.
import {keyForDate,offset,elapsed} from './daily-data.js?v=5';
const datePattern='\\b(?:last night|today|yesterday|\\d{4}-\\d{2}-\\d{2})\\b';
const dates=(text)=>[...new Set(text.toLowerCase().match(new RegExp(datePattern,'g'))??[])];
const resolveDate=(d,bed=false)=>{const today=keyForDate();return d==='yesterday'||(bed&&d==='last night')?offset(today,-1):['last night','today'].includes(d)?today:d;};
export function wakeDate(text){const d=dates(text);return d.length===1?resolveDate(d[0]):null;}
export function validWakeDate(d){return typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(+new Date(d+'T12:00'))&&keyForDate(new Date(d+'T12:00'))===d;}
function part(text,bed=false){
 const d=dates(text),x=text.replace(new RegExp(datePattern,'ig'),' ').replace(/^\s*(?:on\s+)?(?:at\s+)?/i,'').replace(/[!,? ]+$/g,'').trim();
 if(/^midnight[.]?$/i.test(x))return {time:'00:00',date:d.length===1?resolveDate(d[0],bed):null,ambiguousDate:d.length>1};
 if(/^noon[.]?$/i.test(x))return {time:'12:00',date:d.length===1?resolveDate(d[0],bed):null,ambiguousDate:d.length>1};
 const m=/^(\d{1,2})(?::([0-5]\d))?\s*([ap])?\.?m?\.?$/i.exec(x);if(!m)return null;
 let h=Number(m[1]),time=null;if(m[3]){if(h>=1&&h<=12){h=h%12+(m[3].toLowerCase()==='p'?12:0);time=`${String(h).padStart(2,'0')}:${m[2]??'00'}`;}}else if(m[2]&&m[1].length===2&&h<=23)time=`${m[1]}:${m[2]}`;
 return {time,date:d.length===1?resolveDate(d[0],bed):null,ambiguousDate:d.length>1};
}
export function readSleepTimes(text){
 const line=text.trim().replace(/^(?:i (?:went to bed|got into bed|slept)(?: at| from)?\s+|(?:from|bedtime)\s+)/i,'');
 const clauses=line.split(/\s*(?:,?\s+(?:and\s+)?(?:i\s+)?(?:woke up|got up|got out of bed)(?: at)?\s+|\s+(?:to|until|[–—-])\s+|[–—]|(?<=m)-(?=\d)|(?<=:\d{2})-(?=\d{1,2}:))/i);
 if(clauses.length!==2)return null;
 const start=part(clauses[0],true),end=part(clauses[1]);if(!start||!end)return null;
 return {bed:start.time,wake:end.time,bedDate:start.date,date:end.date,ambiguousDate:start.ambiguousDate||end.ambiguousDate};
}
export function sleepPeriod(date,bed,wake,now=new Date(),bedDate=null){
 if(!validWakeDate(date)||bed===wake||bedDate&&!validWakeDate(bedDate))return null;
 const before=offset(date,-1),anchor=bedDate||(bed>wake?before:date);if(anchor!==before&&anchor!==date)return null;
 const night=anchor===before?'previous':'same',start=`${anchor}T${bed}`,end=`${date}T${wake}`,minutes=elapsed(start,end);
 if(!Number.isFinite(minutes)||minutes<=0||minutes>=1440||new Date(end)>now)return null;
 return {date,bed,wake,night,minutes,rested:''};
}
