const {spawnSync}=require('node:child_process');
const {createHash,randomUUID}=require('node:crypto');
const {mkdirSync,writeFileSync,readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {Pool}=require('pg');

async function main() {
  const database = new URL(process.env.DATABASE_URL || 'postgres://invalid');
  if (database.hostname !== '127.0.0.1' || database.port !== '57432' ||
      database.pathname !== '/aforo_performance_test' || database.search || database.hash)
    throw new Error('La carga exige la base aislada aforo_performance_test en 127.0.0.1:57432.');
  const pool=new Pool({connectionString:process.env.DATABASE_URL});
  const stamp=new Date().toISOString().replace(/[:.]/g,'-');
  const target=resolve(process.env.AFORO_K6_OUTPUT||'../specs/006-api-core-sprint2/evidence/k6/'+stamp);
  mkdirSync(target,{recursive:true});
  const runs=[];
  const sources=Object.fromEntries(['contention.js','local.cjs','proxy.cjs','process-sampler.cjs'].map(file=>[
    file,createHash('sha256').update(readFileSync(resolve('load',file))).digest('hex'),
  ]));
  try {
    const sizes=(process.env.AFORO_STEPS||'10,50,100,250,500').split(',').map(Number);
    for (const size of sizes) {
      const capacity=Number(process.env.AFORO_CAPACITY || (size===500 ? 100 : Math.max(1,Math.floor(size/2))));
      if (!Number.isInteger(size) || size<1 || size>2500 || !Number.isInteger(capacity) || capacity<1)
        throw new Error('VU o capacidad fuera de rango.');
      const id='load-'+randomUUID();
      await pool.query('INSERT INTO catalog_events(id,slug,title) VALUES ($1,$1,$2)',[id,'Escenario de contención']);
      await pool.query("INSERT INTO catalog_sectors(event_id,id,name,price_cents) VALUES ($1,'general','General',100)",[id]);
      await pool.query("INSERT INTO sector_inventory(event_id,sector_id,capacity) VALUES ($1,'general',$2)",[id,capacity]);
      const snapshot=async()=> (await pool.query(`SELECT capacity,sold_count,active_holds_count,
        capacity-sold_count-active_holds_count AS available FROM sector_inventory WHERE event_id=$1`,[id])).rows[0];
      const initial=await snapshot();
      const file=resolve(target,'k6-'+size+'.json');
      const base=Number(process.env.AFORO_LAB_BASE||4371);
      if (![4371,4381].includes(base)) throw new Error('Puerto de laboratorio inválido.');
      const port=process.env.AFORO_LAB_DIRECT==='1'?base+1:base;
      const sessionMode=process.env.AFORO_LAB_SESSION_MODE==='prepared'?'prepared':'concurrent';
      const pacingMs=Number(process.env.AFORO_LAB_PACING_MS||0);
      const run=spawnSync(process.env.K6_BIN||'k6',['run','--no-color','--summary-export',file,'-e','VUS='+size,
        '-e','AFORO_PORT='+port,'-e','SESSION_MODE='+sessionMode,'-e','PACING_MS='+pacingMs,'-e','EVENT_ID='+id,'load/contention.js'],
        {encoding:'utf8',windowsHide:true,timeout:240000,maxBuffer:8*1024*1024});
      writeFileSync(resolve(target,'k6-'+size+'.txt'),(run.stdout||'')+(run.stderr||'')+(run.error?.message||''));
      const final=await snapshot();
      let metrics;
      try {metrics=JSON.parse(readFileSync(file,'utf8')).metrics;} catch {metrics={};}
      runs.push({size,eventId:id,port,sessionMode,pacingMs,replicas:Number(process.env.AFORO_LAB_REPLICAS||2),sources,
        proxyTimeoutMs:port===base?Number(process.env.AFORO_LAB_PROXY_TIMEOUT_MS||5000):null,
        proxyProbeFailures:port===base?Number(process.env.AFORO_LAB_PROBE_FAILURES||1):null,
        proxyInFlightLimit:port===base?Number(process.env.AFORO_LAB_INFLIGHT_LIMIT||0):null,
        exitCode:run.status,initial,final,
        oversold:Math.max(0,final.sold_count+final.active_holds_count-final.capacity),
        success:metrics.reservas_exitosas?.count,business:metrics.rechazos_aforo?.count,
        persistedMinusAccepted:metrics.reservas_exitosas ? final.active_holds_count-metrics.reservas_exitosas.count : null,
        technical:metrics.errores_tecnicos?.count,tcpRefused:metrics.conexiones_rechazadas?.count,httpRps:metrics.http_reqs?.rate,
        sessionFailures:metrics.fallos_sesion?.count,proxyNoUpstream:metrics.proxy_sin_instancia?.count,
        proxyUpstreamError:metrics.proxy_error_upstream?.count,
        requests:metrics.http_reqs?.count,peakVus:metrics.vus_max?.max,
        avg:metrics.latencia_reserva?.avg,p50:metrics.latencia_reserva?.med,p95:metrics.latencia_reserva?.['p(95)'],p99:metrics.latencia_reserva?.['p(99)']});
      writeFileSync(resolve(target,'runs.json'),JSON.stringify(runs,null,2));
      console.log(JSON.stringify(runs.at(-1)));
      // Los escenarios de carga son efímeros y aislados por evento. Se ocultan del catálogo
      // público mediante el prefijo reservado; las filas quedan para inspección.
      const result=runs.at(-1);
      if (run.status!==0 || result.oversold || result.success!==Math.min(size,capacity) ||
          result.success!==final.active_holds_count || (result.business??0)!==Math.max(0,size-capacity))
        process.exitCode=1;
    }
  } finally {await pool.end();}
}
main().catch(error=>{console.error(error.message);process.exit(1);});
