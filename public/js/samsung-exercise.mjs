export const samsungFileName=/^com\.samsung\.(?:shealth|health)\.exercise(?:\.[a-z0-9_-]+)*\.csv$/i;
export const maxSamsungBytes=5*1024*1024;
const demo='com.samsung.shealth.exercise,1\nexercise_type,start_time,end_time,time_offset,duration,distance\n1001,2025-01-15 04:30:00.000,2025-01-15 05:02:00.000,UTC+0530,1920000,2400\n1002,2025-01-16 04:30:00.000,2025-01-16 04:48:00.000,UTC+0530,1080000,2500';
export const samsungDemo=()=>parseSamsungExercise(demo);
const known=Object.freeze({1001:'Walking',1002:'Running',11007:'Cycling'});
// CSV supports BOM, CRLF, quoted commas, escaped quotes and quoted line breaks.
function rowsOf(input){
 let buf='',row=[],quote=false,after=false;const rows=[];
 const cell=()=>{if(row.length>=512)throw Error('The export has too many columns.');row.push(buf);buf='';after=false;};
 const line=()=>{cell();if(row.some(x=>x.trim()))rows.push(row);row=[];if(rows.length>25000)throw Error('This file has too many rows for a local import.');};
 for(let i=0;i<input.length;i++){
  const c=input[i];
  if(quote){if(c==='"'){if(input[i+1]==='"'){buf+='"';i++;}else{quote=false;after=true;}}else buf+=c;continue;}
  if(c===','){cell();continue;}
  if(c==='\n'||c==='\r'){if(c==='\r'&&input[i+1]==='\n')i++;line();continue;}
  if(c==='"'){if(buf||after)throw Error('This file contains malformed CSV quoting.');quote=true;continue;}
  if(after){if(c===' '||c==='\t')continue;throw Error('This file contains malformed CSV quoting.');}
  buf+=c;
 }
 if(quote)throw Error('This file contains an unfinished quoted field.');
 if(buf||row.length)line();return rows;
}
const normHeader=x=>x.trim().toLowerCase().replace(/^com\.samsung\.(?:shealth|health)\.exercise\./,'');
function timestamp(value){
 const v=(value??'').trim();if(/^\d{13}$/.test(v))return +v;
 const m=/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})(\.\d{1,3})?Z?$/.exec(v);if(!m)return null;
 const d=Date.parse(`${m[1]}T${m[2]}${m[3]??''}Z`);
 return Number.isFinite(d)&&new Date(d).toISOString().slice(0,19)===`${m[1]}T${m[2]}`?d:null;
}
function timezone(value){
 const v=(value??'').trim();const m=/^(?:UTC|GMT)?([+-])(\d{2}):?(\d{2})$/i.exec(v);
 if(m&&+m[3]<60&&+m[2]<=14){const n=(+m[2]*60+ +m[3])*(m[1]==='-'?-1:1);return Math.abs(n)<=840?n:null;}
 if(/^(?:UTC|GMT|Z)$/i.test(v))return 0;
 if(/^-?\d{1,9}$/.test(v)&&Math.abs(+v)<=50400000&&+v%60000===0)return +v/60000;
 return null;
}
const value=(raw,max)=>/^\d+(?:\.\d+)?$/.test(raw??'')&&+raw>0&&+raw<=max?+raw:null;
export function parseSamsungExercise(text,now=Date.now()){
 if(typeof text!=='string'||text.length>maxSamsungBytes)throw Error('Choose a Samsung exercise CSV under 5 MB.');
 const rows=rowsOf(text.replace(/^\uFEFF/,''));
 const columns=r=>r.map(normHeader);
 const at=rows.slice(0,5).findIndex(r=>['exercise_type','start_time'].every(k=>columns(r).includes(k)));
 if(at<0)throw Error('This is not a supported Samsung workout CSV. Choose the exercise file, not steps, sleep, or the entire download.');
 const head=columns(rows[at]);
 const wanted=['start_time','end_time','exercise_type','time_offset','duration','distance'];
 if(wanted.some(k=>head.filter(h=>h===k).length>1))throw Error('The file contains repeated workout columns.');
 const read=(r,k)=>(r[head.indexOf(k)]??'').trim();const found=new Map();let skipped=0,duplicates=0;
 for(const r of rows.slice(at+1)){
  const code=read(r,'exercise_type'),start=timestamp(read(r,'start_time')),endRaw=read(r,'end_time'),end=timestamp(endRaw);
  if(!/^\d{1,6}$/.test(code)||start===null||start<Date.UTC(2000,0,1)||start>now+86400000||(endRaw&&end===null)||(end!==null&&(end<=start||end-start>86400000))){skipped++;continue;}
  const offset=timezone(read(r,'time_offset'));
  const local=new Date(start+(offset??0)*60000).toISOString();
  const duration=value(read(r,'duration'),86400000),distance=value(read(r,'distance'),500000);
  const key=String(start)+':'+code;
  if(found.has(key)){duplicates++;continue;}
  found.set(key,{key,day:local.slice(0,10),time:local.slice(11,16),offset,label:known[code]??'Workout · Samsung type '+code,minutes:duration===null?null:Math.round(duration/6000)/10,km:distance===null?null:Math.round(distance/10)/100});
 }
 const all=[...found.values()].sort((a,b)=>Number(b.key.split(':')[0])-Number(a.key.split(':')[0])||a.key.localeCompare(b.key));
 return {rows:all.slice(0,50),skipped,duplicates,older:Math.max(0,all.length-50)};
}
