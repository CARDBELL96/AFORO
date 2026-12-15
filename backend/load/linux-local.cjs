const net=require('node:net');
const {spawn}=require('node:child_process');
const {randomBytes}=require('node:crypto');
const {copyFileSync,chmodSync,mkdirSync,openSync,closeSync}=require('node:fs');
const {join}=require('node:path');

if (process.platform!=='linux' || process.env.AFORO_LINUX_LAB!=='1' || !process.env.AFORO_PERF_DB_PASSWORD)
  throw new Error('Usar solo el contenedor Linux del Compose aislado.');
const replicas=Number(process.env.AFORO_LAB_REPLICAS||2);
if (!Number.isInteger(replicas)||replicas<1||replicas>3) throw new Error('Réplicas Linux fuera de rango.');
const base=4371;
const parent=process.env.AFORO_K6_OUTPUT||'/evidence';
const children=[];
const bridges=[];
let stopping=false;
function bridge(port,host,destinationPort) {
  const server=net.createServer(inbound=>{
    const upstream=net.connect({host,port:destinationPort});
    upstream.on('error',()=>inbound.destroy());
    inbound.on('error',()=>upstream.destroy());
    inbound.on('close',()=>upstream.destroy());
    inbound.pipe(upstream).pipe(inbound);
  });
  bridges.push(server);
  return new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.listen(port,'127.0.0.1',resolve);
  });
}
function spawnLogged(env,port,file) {
  const fd=openSync(join(parent,port+'.log'),'a');
  const child=spawn(process.execPath,['--require','./load/process-sampler.cjs',file],{
    stdio:['ignore',fd,fd],env:{...env,PORT:String(port),AFORO_LAB_TELEMETRY:join(parent,'process-'+port+'.jsonl')},
  });
  closeSync(fd);
  children.push(child);
  return child;
}
async function once(env,round) {
  const output=join(parent,'linux-'+replicas+'-'+round);
  mkdirSync(output,{recursive:true});
  const child=spawn(process.execPath,['load/run.cjs'],{stdio:'inherit',env:{...env,AFORO_K6_OUTPUT:output}});
  children.push(child);
  return await new Promise((resolve,reject)=>{
    child.once('error',reject);
    child.once('exit',code=>resolve(code??1));
  });
}
async function main() {
  mkdirSync(parent,{recursive:true});
  copyFileSync('/k6-fixture','/tmp/aforo-k6');
  chmodSync('/tmp/aforo-k6',0o755);
  await Promise.all([bridge(57432,'postgres',5432),bridge(57379,'redis',6379)]);
  const env={
    ...Object.fromEntries(Object.entries(process.env).filter(([key])=>/^(PATH|LANG)$/.test(key))),
    DATABASE_URL:'postgres://aforo_perf:'+encodeURIComponent(process.env.AFORO_PERF_DB_PASSWORD)+'@127.0.0.1:57432/aforo_performance_test',
    REDIS_URL:'redis://127.0.0.1:57379',
    REDIS_CATALOG_NAMESPACE:'aforo-linux-019',
    AFORO_HOST:'127.0.0.1',
    AFORO_DEMO_AUTH:'1',AFORO_JWT_SECRET:randomBytes(32).toString('hex'),
    AFORO_LAB_REPLICAS:String(replicas),AFORO_CAPACITY:'100',
    AFORO_LAB_PROBE_FAILURES:process.env.AFORO_LAB_PROBE_FAILURES||'1',
    AFORO_LAB_PROXY_TIMEOUT_MS:process.env.AFORO_LAB_PROXY_TIMEOUT_MS||'5000',
    AFORO_LAB_INFLIGHT_LIMIT:process.env.AFORO_LAB_INFLIGHT_LIMIT||'0',
    AFORO_STEPS:process.env.AFORO_STEPS||'500',K6_BIN:'/tmp/aforo-k6',
  };
  const apps=Array.from({length:replicas},(_,index)=>base+1+index);
  for(const port of apps) spawnLogged(env,port,'dist/server.js');
  spawnLogged(env,base,'load/proxy.cjs');
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  let ready=false;
  for(let attempt=0;attempt<45;attempt++){
    if(children.some(child=>child.exitCode!==null)) throw new Error('Una instancia Linux terminó antes de iniciar.');
    const checks=await Promise.all([...apps,base].map(async port=>{
      try {
        const reply=await fetch('http://127.0.0.1:'+port+'/health',{signal:AbortSignal.timeout(2000)});
        await reply.text();
        return reply.ok;
      } catch { return false; }
    }));
    if(checks.every(Boolean)){ready=true;break;}
    await wait(500);
  }
  if(!ready) throw new Error('El laboratorio Linux no pasó readiness.');
  const repeats=Number(process.env.AFORO_LAB_REPETITIONS||3);
  if(![1,3].includes(repeats))throw new Error('Solo se admite una o tres repeticiones.');
  for(let round=1;round<=repeats;round++) {
    if(stopping) break;
    process.exitCode=(process.exitCode||0) | await once(env,round);
  }
}
function stop() {
  stopping=true;
  for(const child of children) if(child.exitCode===null && child.signalCode===null)child.kill();
  for(const bridge of bridges)bridge.close();
}
process.once('SIGTERM',stop);
process.once('SIGINT',stop);
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(stop);
