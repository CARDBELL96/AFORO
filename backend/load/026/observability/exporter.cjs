const {createServer}=require('node:http');
const {readFile}=require('node:fs/promises');
async function read(name){
  try{return JSON.parse(await readFile('/evidence/'+name,'utf8'));}catch{return [];}
}
createServer(async(req,res)=>{
  if(req.url!=='/metrics'){res.writeHead(404).end();return;}
  const [runs,resources]=await Promise.all([read('matrix.json'),read('resource-peaks.json')]);
  const lines=[];
  function metric(rows,key,name,id){
    lines.push('# TYPE '+name+' gauge');
    for(const row of rows){
      const scenario=String(row[id]).replace(/-\d{13}$/,'').replace(/[^a-zA-Z0-9_-]/g,'');
      if(scenario&&typeof row[key]==='number'&&Number.isFinite(row[key]))
        lines.push(`${name}{scenario="${scenario}",sample="${String(row[id]).replace(/[^a-zA-Z0-9_-]/g,'')}"} ${row[key]}`);
    }
  }
  metric(runs,'rps','aforo_lab_requests_per_second','scenario');
  metric(runs,'read_p95','aforo_lab_read_p95_ms','scenario');
  metric(runs,'write_p95','aforo_lab_write_p95_ms','scenario');
  metric(runs,'technical_pct','aforo_lab_technical_error_pct','scenario');
  metric(resources,'generatorCpuPct','aforo_lab_generator_cpu_pct','id');
  metric(resources,'generatorMemoryMiB','aforo_lab_generator_memory_mib','id');
  metric(resources,'eventLoopP95PeakMs','aforo_lab_event_loop_p95_peak_ms','id');
  metric(resources,'poolWaitingPeak','aforo_lab_pg_pool_waiting_peak','id');
  res.writeHead(200,{'Content-Type':'text/plain; version=0.0.4; charset=utf-8'}).end(lines.join('\n')+'\n');
}).listen(9100,'0.0.0.0');
