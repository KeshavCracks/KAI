import http from 'node:http';
import {readFile,realpath,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {config,createAnswer} from './knowledge.mjs';
import {createConversation} from './conversation.mjs';
const defaultRoot=fileURLToPath(new URL('../public/',import.meta.url));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.txt':'text/plain; charset=utf-8','.png':'image/png'};
const staticName=/^\/(?:(?:index|workspace)\.html|[a-z-]+\.css|js\/[a-z0-9-]+\.m?js|assets\/(?:bots\/)?[A-Za-z0-9.-]+\.(?:webp|png|svg|woff2|txt))$/;
const security={'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-store','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; script-src 'self'; connect-src 'self'; img-src 'self' data: blob:; font-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"};
async function readJSON(req,limit){const chunks=[];let size=0;for await(const data of req){size+=data.length;if(size>limit)throw Error('Request too large');chunks.push(data);}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)));}
function json(res,status,body){res.writeHead(status,{...security,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(body));}
export async function launch({port=4180,settings=config(),fetcher=fetch,clock=Date.now,root=defaultRoot}={}){
 const files=await realpath(root),answer=createAnswer(settings,{fetcher,clock}),chat=createConversation(settings,{fetcher,clock});
 const app=http.createServer({requestTimeout:12000,headersTimeout:8000,maxHeaderSize:8192},async(req,res)=>{
  try{
   const actualPort=app.address()?.port,host=req.headers.host,hosts=new Set([`127.0.0.1:${actualPort}`,`localhost:${actualPort}`]);
   if(!hosts.has(host))return json(res,403,{error:'Open KAI on localhost.'});
   if(!req.url?.startsWith('/')||req.url.startsWith('//'))return json(res,400,{error:'Invalid request.'});
   const p=req.url.split('?')[0];
   if(p==='/api/knowledge'||p==='/api/chat'){
    const limit=p==='/api/chat'?12200:384;
    if(req.method!=='POST')return json(res,405,{error:'Use POST.'});
    if(req.headers.origin!==`http://${host}`||req.headers['sec-fetch-site']==='cross-site')return json(res,403,{error:'Use the local KAI page.'});
    if(req.headers['content-type']?.split(';')[0].trim()!=='application/json')return json(res,415,{error:'Expected JSON.'});
    if(Number(req.headers['content-length'])>limit){res.setHeader('Connection','close');return json(res,413,{error:'Request too large.'});}
    let plan;try{plan=await readJSON(req,limit);}catch{return json(res,400,{error:'Invalid or oversized JSON.'});}
    return json(res,...await (p==='/api/chat'?chat(plan):answer(plan)));
   }
   if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Method not allowed.'});
   const name=p==='/'?'/workspace.html':p;if(!staticName.test(name))return json(res,404,{error:'Not found.'});
   let file;try{file=await realpath(resolve(files,'.'+name));}catch{return json(res,404,{error:'Not found.'});}
   if(!file.startsWith(files+sep)||!(await stat(file)).isFile())return json(res,404,{error:'Not found.'});
   let content=await readFile(file);
   if(name.endsWith('.html')){
    const marker=`data-kai-local="on" ${name==='/workspace.html'?'data-kai-unified="on" ':''}${settings.provider!=='off'?`data-kai-knowledge="${settings.provider}" `:''}${settings.provider==='groq'?'data-kai-groq-conversation="on" ':''}${settings.provider==='groq'&&settings.boardContext?'data-kai-groq-board-context="on" ':''}`;
    content=Buffer.from(content.toString().replace('<html ',`<html ${marker}`));
   }
   res.writeHead(200,{...security,'Content-Type':types[extname(name)],'Content-Length':content.length});res.end(req.method==='HEAD'?undefined:content);
  }catch{if(!res.headersSent)json(res,500,{error:'Local request failed.'});else if(!res.writableEnded)res.end();}
 });
 await new Promise((ok,fail)=>{app.once('error',fail);app.listen(port,'127.0.0.1',ok);});return app;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 try{const settings=config(),port=process.env.PORT?Number(process.env.PORT):4180;
  if(!Number.isInteger(port)||port<1024||port>65535)throw Error('PORT must be between 1024 and 65535.');
  await launch({port,settings});console.log(`KAI: http://127.0.0.1:${port} (AI: ${settings.provider})`);
 }catch(err){console.error(err.message);process.exitCode=1;}
}
