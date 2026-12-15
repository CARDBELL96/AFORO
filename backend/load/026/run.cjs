const {spawn}=require('node:child_process');
const {readFile,writeFile,appendFile}=require('node:fs/promises');
const {createWriteStream}=require('node:fs');
const {join}=require('node:path');
const output='specs/026-performance-and-concurrency/evidence';
const compose=['compose','-f','backend/load/compose.026.yaml'];
const schedule=[
 ['a-100','api-a',100,'30s'],['a-500','api-a',500,'45s'],['a-1000','api-a',1000,'45s'],['a-2500','api-a',2500,'45s'],
 ['a-open','api-a',150,'45s','arrival'],
 ['b-100','api-b',100,'30s'],['b-500','api-b',500,'45s'],['b-1000','api-b',1000,'45s'],['b-2500','api-b',2500,'45s'],
 ['b-5000','api-b',5000,'5m'],['b-spike','api-b',5000,'25s','spike'],['b-open','api-b',300,'60s','arrival'],
 ['b-soak','api-b',500,'30m'],['b-recovery','api-b',10,'30s'],
 ['c-500','proxy-c',500,'45s'],['c-1000','proxy-c',1000,'45s'],['c-2500','proxy-c',2500,'45s'],['c-5000','proxy-c',5000,'50s'],['c-5000-paced','proxy-c',5000,'5m30s','closed',20,30],
 ['c-5000-paced-memory','proxy-c',5000,'5m30s','closed',20,30],
];
const known=new Set(['a-smoke',...schedule.map(item=>item[0])]);
function docker(args,log){
  return new Promise((resolve,reject)=>{
    const proc=spawn('docker',args,{windowsHide:true});
    let stdout='';
    proc.stdout.on('data',chunk=>{if(log) log.write(chunk); else stdout+=chunk;});
    proc.stderr.on('data',chunk=>{if(log) log.write(chunk);});
    proc.once('error',reject);
    proc.once('close',code=>resolve({code,stdout}));
  });
}
async function sample(id,run){
  const list=await docker(['ps','--filter','label=com.docker.compose.project=aforo-perf-026','--format','{{.Names}}']);
  const names=list.stdout.trim().split(/\r?\n/).filter(name=>name.startsWith('aforo-perf-026-'));
  if(!names.length)return;
  const stats=await docker(['stats','--no-stream','--format','{{json .}}',...names]);
  if(stats.code===0)
    await appendFile(join(output,'resources.jsonl'),JSON.stringify({id,run,time:new Date().toISOString(),containers:
      stats.stdout.trim().split(/\r?\n/).filter(Boolean).map(JSON.parse)})+'\n');
}
async function main(){
  const requested=process.argv.slice(2);
  if(requested.some(name=>!known.has(name)))throw new Error('Escenario desconocido.');
  const tests=[['a-smoke','api-a',10,'20s'],...schedule].filter(([id])=>requested.length?requested.includes(id):!id.startsWith('c-'));
  const results=[];
  for(const [id,target,vus,duration,mode='closed',pace=2,spread=0] of tests){
    if(id==='c-5000-paced-memory'){
      const sql=await readFile(join(__dirname,'replenish-retry.sql'),'utf8');
      const stock=await docker([...compose,'exec','-T','postgres','psql','-X','-v','ON_ERROR_STOP=1',
        '-U','aforo_lab','-d','aforo_national_test','-c',sql]);
      if(stock.code!==0)throw new Error('No se pudo reponer la disponibilidad del catálogo sintético.');
      await writeFile(join(output,'paced-retry-stock.txt'),stock.stdout);
    }
    const start=new Date().toISOString();
    const logfile=createWriteStream(join(output,id+'.log'));
    let reading=false;
    const timer=setInterval(async()=>{
      if(reading)return;
      reading=true;
      try{await sample(id,start);}catch(e){console.warn('Muestra de recursos omitida:',e.message);}finally{reading=false;}
    },8000);
    console.log('Inicia',id,vus,duration,mode);
    try{
      const composeFiles=id==='c-5000-paced-memory'?[...compose,'-f','backend/load/compose.026-generator.yaml']:compose;
      const run=await docker([...composeFiles,'run','--rm','--name','aforo-perf-026-load-'+id,
        '-e','TARGET='+target,'-e','VUS='+vus,'-e','DURATION='+duration,'-e','MODE='+mode,
        '-e','PACE_SEC='+pace,'-e','START_SPREAD_SEC='+spread,
        '-e','RUN_ID='+id+'-'+Date.now(),'k6','run','--no-color','/lab/traffic.js'],logfile);
      results.push({id,target,vus,duration,mode,pace,spread,start,end:new Date().toISOString(),exitCode:run.code});
      console.log('Termina',id,run.code);
      await writeFile(join(output,'schedule-'+tests[0][0]+'.json'),JSON.stringify(results,null,2));
    }finally{clearInterval(timer);logfile.end();}
  }
  if(results.some(run=>run.exitCode!==0))process.exitCode=1;
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
