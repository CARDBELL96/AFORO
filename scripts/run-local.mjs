import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const root=fileURLToPath(new URL('..',import.meta.url));
const inherited=process.env;
function requireLocal(name,protocols) {
  let url;
  try{url=new URL(inherited[name]??'');}catch{throw new Error('Configura '+name+' con una URL local válida.');}
  if(!protocols.includes(url.protocol) || !['127.0.0.1','localhost','[::1]'].includes(url.hostname))
    throw new Error(name+' debe apuntar a loopback.');
}
requireLocal('DATABASE_URL',['postgres:','postgresql:']);
if(inherited.REDIS_URL)requireLocal('REDIS_URL',['redis:','rediss:']);
if(!inherited.AFORO_MAIL_OUTBOX)throw new Error('Configura AFORO_MAIL_OUTBOX absoluto de laboratorio.');
const port=4311;
const phoneOrigin=inherited.AFORO_LOCAL_ACCESS_ORIGIN;
const origins=[5173,5175,5176].map(p=>'http://127.0.0.1:'+p);
if(phoneOrigin){
  let url;
  try{url=new URL(phoneOrigin);}catch{throw new Error('Configura AFORO_LOCAL_ACCESS_ORIGIN con un origen HTTPS exacto.');}
  if(url.protocol!=='https:' || url.origin!==phoneOrigin)throw new Error('Configura AFORO_LOCAL_ACCESS_ORIGIN con un origen HTTPS exacto.');
  origins.push(phoneOrigin);
}
const env={...inherited,NODE_ENV:'development',PORT:String(port),AFORO_HOST:'127.0.0.1',AFORO_IDENTITY_ENABLED:'1',
  AFORO_DEMO_AUTH:'0',AFORO_WEB_ORIGIN:'http://127.0.0.1:5173',
  AFORO_CORS_ORIGINS:origins.join(','),
  AFORO_DEV_API_TARGET:'http://127.0.0.1:'+port,VITE_AFORO_API_ORIGIN:'',
  VITE_AFORO_CORE:'1',VITE_AFORO_IDENTITY:'1',VITE_AFORO_PUBLISHED_CATALOG:'1',VITE_AFORO_INDEXABLE:'0',
  VITE_AFORO_STUDIO_CORE:'1',GEMINI_API_KEY:'',AI_MODEL:'',RESEND_API_KEY:'',AFORO_MAIL_FROM:'',
  VITE_GOOGLE_MAPS_KEY:'',VITE_GOOGLE_MAPS_MAP_ID:''};
const commands=[
  ['backend','dist/server.js',[]],
  ['apps/web','node_modules/vite/bin/vite.js',['--host','127.0.0.1','--port','5173','--strictPort']],
  ['apps/studio','node_modules/vite/bin/vite.js',['--host','127.0.0.1','--port','5175','--strictPort']],
  ['.','apps/web/node_modules/vite/bin/vite.js',['apps/access','--config','apps/access/vite.config.mjs']],
];
for(const [folder,file] of commands)if(!existsSync(resolve(root,folder,file)))throw new Error('Falta '+folder+'/'+file);
const children=[];
let stopping=false;
function stop(code){
  if(stopping)return;
  stopping=true;
  process.exitCode=code;
  for(const child of children)if(child.exitCode===null)child.kill();
}
for(const [folder,file,args] of commands) {
  const child=spawn(process.execPath,[file,...args],{cwd:resolve(root,folder),env,stdio:'inherit'});
  children.push(child);
  child.on('exit',()=>stop(1));
  child.on('error',()=>stop(1));
}
process.on('SIGINT',()=>stop(0));
process.on('SIGTERM',()=>stop(0));
