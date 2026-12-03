const {spawnSync}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const {mkdirSync,writeFileSync,readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const {Pool}=require('pg');

async function main() {
  if (!process.env.DATABASE_URL || !new URL(process.env.DATABASE_URL).pathname.endsWith('_demo'))
    throw new Error('La carga exige una base de demostración terminada en _demo.');
  const pool=new Pool({connectionString:process.env.DATABASE_URL});
  const stamp=new Date().toISOString().replace(/[:.]/g,'-');
  const target=resolve(process.env.AFORO_K6_OUTPUT||'../specs/006-api-core-sprint2/evidence/k6/'+stamp);
  mkdirSync(target,{recursive:true});
  const runs=[];
  try {
    for (const size of (process.env.AFORO_STEPS||'50,100,250,500,1000,2000').split(',').map(Number)) {
      const id='load-'+randomUUID(),capacity=Math.max(1,Math.floor(size/2));
      await pool.query('INSERT INTO catalog_events VALUES ($1,$1,$2)',[id,'Escenario de contención']);
      await pool.query("INSERT INTO catalog_sectors VALUES ($1,'general','General',100)",[id]);
      await pool.query("INSERT INTO sector_inventory(event_id,sector_id,capacity) VALUES ($1,'general',$2)",[id,capacity]);
      const snapshot=async()=> (await pool.query(`SELECT capacity,sold_count,active_holds_count,
        capacity-sold_count-active_holds_count AS available FROM sector_inventory WHERE event_id=$1`,[id])).rows[0];
      const initial=await snapshot();
      const file=resolve(target,'k6-'+size+'.json');
      const run=spawnSync(process.env.K6_BIN||'k6',['run','--no-color','--summary-export',file,'-e','VUS='+size,'-e','EVENT_ID='+id,'load/contention.js'],{encoding:'utf8',windowsHide:true});
      writeFileSync(resolve(target,'k6-'+size+'.txt'),(run.stdout||'')+(run.stderr||'')+(run.error?.message||''));
      const final=await snapshot();
      let metrics;
      try {metrics=JSON.parse(readFileSync(file,'utf8')).metrics;} catch {metrics={};}
      runs.push({size,eventId:id,exitCode:run.status,initial,final,
        oversold:Math.max(0,final.sold_count+final.active_holds_count-final.capacity),
        success:metrics.reservas_exitosas?.count,business:metrics.rechazos_aforo?.count,
        technical:metrics.errores_tecnicos?.count,httpRps:metrics.http_reqs?.rate,
        avg:metrics.latencia_reserva?.avg,p50:metrics.latencia_reserva?.med,p95:metrics.latencia_reserva?.['p(95)'],p99:metrics.latencia_reserva?.['p(99)']});
      writeFileSync(resolve(target,'runs.json'),JSON.stringify(runs,null,2));
      console.log(JSON.stringify(runs.at(-1)));
      // Los escenarios de carga son efímeros y aislados por evento. Se ocultan del catálogo
      // público mediante el prefijo reservado; las filas quedan para inspección.
      if (run.status!==0) process.exitCode=1;
    }
  } finally {await pool.end();}
}
main().catch(error=>{console.error(error.message);process.exit(1);});
