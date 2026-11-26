const {mkdirSync,readFileSync,writeFileSync}=require('node:fs');
const {spawn}=require('node:child_process');
const {resolve}=require('node:path');

async function request(port,path) {
  const response=await fetch('http://127.0.0.1:'+port+path);
  if(!response.ok) throw new Error(path+' devolvió '+response.status);
  return response.json();
}
function runK6(executable,args,port) {
  return new Promise((done,reject)=>{
    let log='';
    const child=spawn(executable,args,{env:{...process.env,AFORO_PORT:port},windowsHide:true});
    child.stdout.on('data',chunk=>{log+=chunk;});
    child.stderr.on('data',chunk=>{log+=chunk;});
    child.on('error',reject);
    child.on('close',status=>done({status,log}));
  });
}
async function run() {
  const root=resolve(process.env.AFORO_CACHE_OUTPUT||'../specs/006-api-core-sprint2/closure/evidence/catalog-'+Date.now());
  mkdirSync(root,{recursive:true});
  const rows=[];
  let index=0;
  for (const mode of ['postgres','redis','redis','postgres']) {
    const port=mode==='redis'?(process.env.AFORO_REDIS_PORT||'4312'):(process.env.AFORO_PG_PORT||'4313');
    const warm=await request(port,'/api/v1/catalog/events');
    if(warm.length!==20) throw new Error('Se esperan las mismas 20 propuestas.');
    const before=await request(port,'/metrics/cache');
    if(before.enabled!==(mode==='redis'))throw new Error('Modo de catálogo incorrecto');
    if (mode==='redis') {
      await request(port,'/api/v1/catalog/events');
      if ((await request(port,'/metrics/cache')).hits<=before.hits) throw new Error('Se requiere Redis disponible y una lectura servida desde caché.');
    }
    const snapshot=await request(port,'/metrics/cache');
    const basename=resolve(root,++index+'-'+mode);
    const file=basename+'.json';
    const result=await runK6(process.env.K6_BIN||'k6',['run','--no-color','--quiet','--summary-export',file,'load/catalog.js'],port);
    writeFileSync(basename+'.txt',result.log);
    const metrics=JSON.parse(readFileSync(file,'utf8')).metrics;
    const after=await request(port,'/metrics/cache');
    const counters=Object.fromEntries(Object.keys(snapshot).filter(key=>key!=='enabled').map(key=>[key,after[key]-snapshot[key]]));
    const time=metrics.http_req_duration;
    rows.push({mode,status:result.status,p50:time.med,p95:time['p(95)'],p99:time['p(99)'],httpRps:metrics.http_reqs.rate,
      requests:metrics.http_reqs.count,failures:metrics.http_req_failed.passes,dropped:metrics.dropped_iterations?.count??0,counters});
    writeFileSync(resolve(root,'comparison.json'),JSON.stringify(rows,null,2));
    console.log(JSON.stringify(rows.at(-1)));
    if(result.status)process.exitCode=1;
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
