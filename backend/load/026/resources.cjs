const {readFile,writeFile}=require('node:fs/promises');
const {join}=require('node:path');
const root=process.argv[2]||'specs/026-performance-and-concurrency/evidence';
async function get(file,empty=''){return readFile(join(root,file),'utf8').catch(()=>empty);}
const jsonl=text=>text.split(/\r?\n/).filter(Boolean).map(line=>JSON.parse(line));
function memory(text){
  const [value,unit]=text.split(' / ')[0].match(/[\d.]+|[A-Za-z]+/g)||[];
  return Number(value)*({B:2**-20,KiB:2**-10,MiB:1,GiB:1024,kB:1000/2**20,MB:1e6/2**20,GB:1e9/2**20}[unit]??1);
}
const max=(list)=>list.length?Math.round(Math.max(...list)*100)/100:null;
async function main(){
 const profiles=[
   ...JSON.parse(await get('schedule-a-smoke.json','[]')),
   ...JSON.parse(await get('schedule-c-500.json','[]')),
   ...JSON.parse(await get('schedule-c-5000-paced-memory.json','[]')),
 ];
 const resources=jsonl(await get('resources.jsonl'));
 const samples={};
 for(const service of ['api-a','api-b','api-c1','api-c2'])
   samples[service]=jsonl(await get(service+'-process.jsonl'));
 const rows=profiles.map(profile=>{
   const stage=resources.filter(sample=>sample.id===profile.id&&sample.run===profile.start);
   const find=(key)=>stage.flatMap(sample=>sample.containers.filter(container=>container.Name.includes(key)));
   const app=find(profile.target==='proxy-c'?'api-c':'-'+profile.target+'-');
   const gen=find('-load-');
   const pg=find('-postgres-');
   const redis=find('-redis-');
   const processes=(profile.target==='proxy-c'?[...samples['api-c1'],...samples['api-c2']]:samples[profile.target]??[])
     .filter(sample=>sample.time>=profile.start&&sample.time<=profile.end);
   return {id:profile.id,samples:stage.length,apiCpuPct:max(app.map(item=>parseFloat(item.CPUPerc))),
     generatorCpuPct:max(gen.map(item=>parseFloat(item.CPUPerc))),postgresCpuPct:max(pg.map(item=>parseFloat(item.CPUPerc))),
     redisCpuPct:max(redis.map(item=>parseFloat(item.CPUPerc))),
     apiMemoryMiB:max(app.map(item=>memory(item.MemUsage))),generatorMemoryMiB:max(gen.map(item=>memory(item.MemUsage))),
     postgresMemoryMiB:max(pg.map(item=>memory(item.MemUsage))),redisMemoryMiB:max(redis.map(item=>memory(item.MemUsage))),
     eventLoopP95PeakMs:max(processes.map(sample=>sample.lagP95Ms)),
     activeRequestsPeak:max(processes.map(sample=>sample.maxActive)),
     poolWaitingPeak:max(processes.flatMap(sample=>sample.pools.map(pool=>pool.waiting))),
     acquisitionMaxMs:max(processes.map(sample=>sample.pg.acquisitionMaxMs)),
     queryMaxMs:max(processes.map(sample=>sample.pg.queryMaxMs))};
 });
 if(!rows.length)throw new Error('Sin escenarios completados para analizar.');
 await writeFile(join(root,'resource-peaks.json'),JSON.stringify(rows,null,2)+'\n');
 const keys=Object.keys(rows[0]);
 await writeFile(join(root,'resource-peaks.csv'),keys.join(',')+'\n'+rows.map(row=>keys.map(key=>row[key]??'').join(',')).join('\n')+'\n');
 console.log('Picos de recursos e instrumentación por escenario:',rows.length);
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
