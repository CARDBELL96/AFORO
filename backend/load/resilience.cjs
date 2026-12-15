const { writeFileSync } = require('node:fs');
const { join } = require('node:path');
const assert = require('node:assert/strict');
const { Pool } = require('pg');

module.exports = async function resilience({ children, run, output, wait, startReplica, databaseUrl }) {
  const endpoint = 'http://127.0.0.1:4371/api/v1/catalog/events';
  const results = [];
  const events = [];
  const db = new Pool({connectionString:databaseUrl, connectionTimeoutMillis:3000});
  db.on('error',()=>{});
  const count = async () => (await db.query(`SELECT
    (SELECT count(*) FROM payments) AS payments,
    (SELECT count(*) FROM tickets) AS tickets,
    (SELECT count(*) FROM access_admissions) AS admissions`)).rows[0];
  const before = await count();
  let after;
  async function probe(phase, ms) {
    const end = Date.now()+ms;
    do {
      const start = Date.now();
      const response = await fetch(endpoint,{signal:AbortSignal.timeout(3500)}).catch(()=>null);
      results.push({phase,time:new Date(start).toISOString(),ms:Date.now()-start,status:response?.status??null,
        replica:response?.headers.get('x-aforo-lab-replica')??null});
      await response?.text().catch(()=>{});
      await wait(200);
    } while (Date.now()<end);
  }
  async function container(name, action) {
    events.push({name,action,begin:new Date().toISOString()});
    if (await run('docker',[action,'aforo-perf-019-'+name+'-1'])) throw new Error('Falló '+action+' para '+name);
    events.at(-1).end=new Date().toISOString();
  }
  try {
    await probe('baseline',1500);
    events.push({name:'replica-4372',action:'terminate',begin:new Date().toISOString()});
    children[0].kill();
    await probe('replica_down',3500);
    children[0]=startReplica(4372);
    await probe('replica_recovery',6000);
    for (const service of ['redis','postgres']) {
      await container(service,'stop');
      try { await probe(service+'_down',4000); }
      finally { await container(service,'start'); }
      await probe(service+'_recovery',10000);
    }
    if (process.env.AFORO_LAB_CHAOS_K6==='1') {
      events.push({name:'redis',action:'pause-writes-and-reads',begin:new Date().toISOString()});
      const paused=await run('docker',['exec','aforo-perf-019-redis-1','redis-cli','CLIENT','PAUSE','3000','ALL']);
      if (paused!==0) throw new Error('No se pudo simular latencia Redis.');
      await probe('redis_delayed',4000);
    }
    after = await count();
    assert.deepEqual(after,before);
  } finally {
    writeFileSync(join(output,'resilience.json'),JSON.stringify({before,after,events,results},null,2));
    await db.end();
  }
};
