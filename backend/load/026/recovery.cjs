const {spawn}=require('node:child_process');
const {appendFile}=require('node:fs/promises');
const {createWriteStream}=require('node:fs');
const compose=['compose','-f','backend/load/compose.026.yaml'];
const directory='specs/026-performance-and-concurrency/evidence';
function docker(args,log){
  return new Promise((resolve,reject)=>{
    const child=spawn('docker',[...compose,...args],{windowsHide:true});
    let stdout='';
    child.stdout.on('data',data=>{if(log)log.write(data);else stdout+=data;});
    if(log)child.stderr.on('data',data=>log.write(data));
    child.once('error',reject);
    child.once('close',code=>resolve({code,stdout}));
  });
}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function record(phase,details){
  await appendFile(directory+'/recovery.jsonl',JSON.stringify({phase,time:new Date().toISOString(),...details})+'\n');
}
async function probe(phase){
  const script=`(async()=>{
    const endpoints=['/health','/api/v1/catalog/events','/metrics/cache'];
    for(const route of endpoints){
      const start=performance.now();
      try{
        const response=await fetch('http://api-b:4310'+route,{signal:AbortSignal.timeout(2500),redirect:'error'});
        const data=await response.json();
        console.log(JSON.stringify({route,status:response.status,ms:Math.round(performance.now()-start),
          evidence:route==='/metrics/cache'?data:undefined}));
      }catch{console.log(JSON.stringify({route,status:0,ms:Math.round(performance.now()-start)}));}
    }
  })()`;
  const result=await docker(['exec','-T','api-a','node','-e',script]);
  const rows=result.stdout.trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);
  await record(phase,{exitCode:result.code,requests:rows});
  return rows;
}
async function main(){
  await probe('ready');
  await probe('warm');
  let stopped=false;
  try{
    const result=await docker(['stop','--timeout','3','redis']);
    if(result.code!==0)throw new Error('Redis de laboratorio no se detuvo.');
    stopped=true;
    await probe('redis-off');
  }finally{
    if(stopped){
      const result=await docker(['start','redis']);
      if(result.code!==0) throw new Error('Redis de laboratorio no reinició.');
    }
  }
  await sleep(1500);
  await probe('redis-cold');
  await probe('redis-warm');
  const log=createWriteStream(directory+'/restart-traffic.log');
  const traffic=docker(['run','--rm','-e','TARGET=api-b','-e','VUS=100','-e','DURATION=35s',
    '-e','RUN_ID=restart-'+Date.now(),'k6','run','--no-color','/lab/traffic.js'],log).finally(()=>log.end());
  await sleep(10000);
  const start=Date.now();
  const restarting=docker(['restart','--timeout','3','api-b']);
  let ready=false;
  for(let i=0;i<12&&!ready;i++){
    const rows=await probe('api-restart');
    ready=Date.now()-start>2500 && rows.some(row=>row.route==='/health'&&row.status===200);
    if(!ready)await sleep(700);
  }
  const state=await restarting;
  await record('api-restored',{ready,elapsedMs:Date.now()-start,exitCode:state.code});
  const exercised=await traffic;
  await record('restart-traffic-exit',{exitCode:exercised.code});
  if(!ready||state.code!==0)process.exitCode=1;
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
