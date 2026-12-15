const {createReadStream}=require('node:fs');
const {writeFile}=require('node:fs/promises');
const {createInterface}=require('node:readline');
const source=process.argv[2]||'test-results/026-fixtures/endpoints-raw.csv';
const root='specs/026-performance-and-concurrency/evidence';
const parse=line=>[...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(x=>
  x[1]===undefined?x[2]:x[1].replaceAll('""','"'));
const percentile=(sorted,p)=>Number(sorted[Math.max(0,Math.ceil(sorted.length*p)-1)]?.toFixed(2)??0);
async function main(){
  const reader=createInterface({input:createReadStream(source),crlfDelay:Infinity});
  const routes=new Map(),status=new Map();
  let header;
  for await(const line of reader){
    if(!header){header=new Map(parse(line).map((value,index)=>[value,index]));continue;}
    const row=parse(line);
    const field=key=>row[header.get(key)];
    const metric=field('metric_name');
    if(metric!=='http_req_duration')continue;
    const name=field('name');
    const time=Number(field('metric_value'));
    const code=field('status');
    if(!name||!Number.isFinite(time))continue;
    if(!routes.has(name))routes.set(name,[]);
    routes.get(name).push(time);
    const key=name+'|'+code;
    status.set(key,(status.get(key)??0)+1);
  }
  if(!routes.size)throw new Error('CSV sin métricas de endpoints.');
  const results=[...routes].map(([name,values])=>{
    const sorted=values.sort((a,b)=>a-b);
    return {name,requests:sorted.length,p50:percentile(sorted,.5),p90:percentile(sorted,.9),p95:percentile(sorted,.95),
      p99:percentile(sorted,.99),max:percentile(sorted,1),status:Object.fromEntries([...status].filter(([key])=>key.startsWith(name+'|'))
        .map(([key,count])=>[key.slice(name.length+1),count]))};
  });
  await writeFile(root+'/endpoints.json',JSON.stringify(results,null,2)+'\n');
  await writeFile(root+'/endpoints.csv','endpoint,requests,p50_ms,p90_ms,p95_ms,p99_ms,max_ms,http_status\n'+
    results.map(r=>[r.name,r.requests,r.p50,r.p90,r.p95,r.p99,r.max,Object.entries(r.status).map(([k,v])=>k+'='+v).join('|')].join(',')).join('\n')+'\n');
  console.log('Endpoints desglosados:',results.length);
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
