const { spawn, spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { mkdirSync, appendFileSync, closeSync, openSync } = require('node:fs');
const { resolve } = require('node:path');
const { Pool } = require('pg');

const password = process.env.AFORO_PERF_DB_PASSWORD;
if (!password) throw new Error('Define AFORO_PERF_DB_PASSWORD para el Compose local.');
const replicas = Number(process.env.AFORO_LAB_REPLICAS || 2);
if (!Number.isInteger(replicas) || replicas < 1 || replicas > 5) throw new Error('Réplicas fuera de rango.');
const base = Number(process.env.AFORO_LAB_BASE || 4371);
if (![4371,4381].includes(base)) throw new Error('Puerto de laboratorio inválido.');
const direct = process.env.AFORO_LAB_DIRECT === '1';
if (direct && (process.env.AFORO_LAB_INTEGRITY==='1' || process.env.AFORO_LAB_RESILIENCE==='1' || process.env.AFORO_LAB_PROFILE || !process.env.AFORO_CAPACITY))
  throw new Error('El modo directo solo se usa para una corrida acotada de reservas.');
if (base !== 4371 && process.env.AFORO_LAB_RESILIENCE==='1')
  throw new Error('Para esta modalidad usa los puertos predeterminados.');
if (process.env.AFORO_LAB_INTEGRITY === '1' && replicas !== 2) throw new Error('La evidencia de integridad exige dos réplicas.');
const output = resolve(process.env.AFORO_K6_OUTPUT || './load/results');
mkdirSync(output, { recursive: true });
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
  !/^(AFORO_|MERCADO_PAGO_|REDIS_URL$|DATABASE_URL$|RESEND_|NODE_ENV$|NODE_OPTIONS$|PORT$)/.test(key)));
Object.assign(env, {
  DATABASE_URL: 'postgres://aforo_perf:' + encodeURIComponent(password) + '@127.0.0.1:57432/aforo_performance_test',
  REDIS_URL: 'redis://127.0.0.1:57379',
  AFORO_JWT_SECRET: randomBytes(32).toString('hex'),
  AFORO_DEMO_AUTH: '1',
  AFORO_OPERATOR_KEY: randomBytes(32).toString('hex'),
  AFORO_K6_OUTPUT: output,
  AFORO_STEPS: process.env.AFORO_STEPS,
  AFORO_CAPACITY: process.env.AFORO_CAPACITY,
  AFORO_LAB_REPLICAS: String(replicas),
  AFORO_LAB_BASE: String(base),
  AFORO_LAB_ATTEMPTS: process.env.AFORO_LAB_ATTEMPTS,
  AFORO_LAB_PROXY_TIMEOUT_MS: process.env.AFORO_LAB_PROXY_TIMEOUT_MS,
  AFORO_LAB_PROBE_FAILURES: process.env.AFORO_LAB_PROBE_FAILURES,
  AFORO_LAB_INFLIGHT_LIMIT: process.env.AFORO_LAB_INFLIGHT_LIMIT,
  AFORO_LAB_DIRECT: process.env.AFORO_LAB_DIRECT,
  AFORO_LAB_SESSION_MODE: process.env.AFORO_LAB_SESSION_MODE,
  AFORO_LAB_PACING_MS: process.env.AFORO_LAB_PACING_MS,
  K6_BIN: process.env.K6_BIN,
});
for (const key of Object.keys(env)) if (env[key] === undefined) delete env[key];

const children = [];
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function run(file, args, extra = {}) {
  const child = spawn(file, args, { env: { ...env, ...extra }, stdio: 'inherit', windowsHide: true });
  return await new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', code => resolve(code ?? 1));
  });
}

async function main() {
  if (await run(process.execPath, ['dist/db/deploy.js', 'migrate']) ||
      await run(process.execPath, ['node_modules/tsx/dist/cli.mjs', 'scripts/setup.ts']))
    throw new Error('Falló la preparación de la base aislada.');
  function startReplica(port, file = 'dist/server.js') {
    const fd = openSync(resolve(output, port + '.log'), 'a');
    const child = spawn(process.execPath, ['--require','./load/process-sampler.cjs',file], {
      env: { ...env, PORT: String(port), AFORO_LAB_TELEMETRY: resolve(output,'process-'+port+'.jsonl') },
      stdio: ['ignore', fd, fd], windowsHide: true });
    closeSync(fd);
    return child;
  }
  const ports=Array.from({length:replicas},(_,index)=>base+1+index);
  for (const port of ports) children.push(startReplica(port));
  if (!direct) children.push(startReplica(base, 'load/proxy.cjs'));
  const readinessPorts=direct?ports:[...ports,base];
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt++) {
    if (children.some(child=>child.exitCode!==null)) throw new Error('Una instancia terminó antes de estar lista.');
    try {
      const checks=await Promise.all(readinessPorts.map(port=>fetch('http://127.0.0.1:'+port+'/health',
        {signal:AbortSignal.timeout(2000)})));
      ready=checks.every(response=>response.ok);
      await Promise.all(checks.map(response=>response.text()));
    } catch {}
    if (ready) break;
    await wait(500);
  }
  if (!ready) throw new Error('El laboratorio no pasó el health check.');
  const observer = new Pool({connectionString:env.DATABASE_URL,max:1,connectionTimeoutMillis:1500});
  observer.on('error',()=>{});
  let samplePending=false;
  const telemetry=setInterval(async()=>{
    if (samplePending) return;
    samplePending=true;
    const collect=async port=>{
      try {
        const response=await fetch('http://127.0.0.1:'+port+'/metrics/cache',{signal:AbortSignal.timeout(1500)});
        return {port,status:response.status,metrics:response.ok?await response.json():null};
      } catch { return {port,status:null,metrics:null}; }
    };
    try {
      const start=performance.now();
      const {rows:[postgres]}=await observer.query({text:`SELECT
        count(*)::int AS connections,count(*) FILTER (WHERE state='active')::int AS active,
        count(*) FILTER (WHERE wait_event_type='Lock')::int AS waiting
        FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid()`,query_timeout:1500});
      const postgresProbeMs=performance.now()-start;
      const cache=await Promise.all(ports.map(collect));
      appendFileSync(resolve(output,'dependencies.jsonl'),JSON.stringify({
        time:new Date().toISOString(),postgres,postgresProbeMs,cache,
      })+'\n');
    } catch {
      appendFileSync(resolve(output,'dependencies.jsonl'),JSON.stringify({time:new Date().toISOString(),observed:false})+'\n');
    } finally {samplePending=false;}
  },5000);
  const stats = setInterval(() => {
    const sample = spawnSync('docker', ['stats', '--no-stream', '--format', '{{json .}}',
      'aforo-perf-019-postgres-1', 'aforo-perf-019-redis-1'], { windowsHide: true, encoding: 'utf8', timeout: 4000 });
    if (sample.status === 0) appendFileSync(resolve(output, 'resources.jsonl'),
      JSON.stringify({ time: new Date().toISOString(), containers: sample.stdout.trim().split(/\r?\n/).map(JSON.parse) }) + '\n');
  }, 7000);
  try {
    const binary = process.env.K6_BIN || 'k6';
    if (process.env.AFORO_LAB_PROFILE) {
      process.exitCode = await run(binary, ['run', '--summary-export', resolve(output, 'read.json'),
        '-e', 'PROFILE='+process.env.AFORO_LAB_PROFILE, '-e', 'VUS='+(process.env.AFORO_LAB_VUS||'50'),
        '-e', 'AFORO_PORT='+base, '-e', 'RATE='+(process.env.AFORO_LAB_RATE||'100'),
        'load/availability-read.js']);
      return;
    }
    if (process.env.AFORO_LAB_INTEGRITY === '1') {
      process.exitCode = await run(process.execPath, ['load/integrity.cjs']);
      return;
    }
    if (process.env.AFORO_LAB_RESILIENCE === '1') {
      const concurrent=process.env.AFORO_LAB_CHAOS_K6==='1'
        ? run(binary,['run','--summary-export',resolve(output,'chaos-read.json'),'-e','PROFILE=chaos','-e','VUS=10',
            'load/availability-read.js']).catch(error=>{console.error(error.message);return 1;})
        : null;
      if (concurrent) await wait(3000);
      try { await require('./resilience.cjs')({ children, run, output, wait, startReplica, databaseUrl:env.DATABASE_URL }); }
      finally { if (concurrent) process.exitCode=await concurrent; }
      return;
    }
    process.exitCode = await run(process.execPath, ['load/run.cjs']);
    process.exitCode |= await run(process.execPath, ['load/report.cjs', output]);
    if (!process.env.AFORO_CAPACITY) {
      const reading = await run(binary, ['run', '--summary-export', resolve(output, 'read-50.json'), 'load/availability-read.js']);
      process.exitCode |= reading;
    }
  } finally {
    clearInterval(stats);
    clearInterval(telemetry);
    await observer.end();
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; })
  .finally(async () => {
    await Promise.all(children.map(child=>new Promise(resolve=>{
      if (child.exitCode!==null || child.signalCode!==null) {resolve();return;}
      const timer=setTimeout(resolve,3000);
      child.once('exit',()=>{clearTimeout(timer);resolve();});
      child.kill();
    })));
  });



