const { spawn } = require('node:child_process');
const { createWriteStream } = require('node:fs');
const { mkdir, readFile, writeFile, appendFile } = require('node:fs/promises');
const { join } = require('node:path');

const project = 'aforo-perf-027';
const evidence = 'specs/027-sustained-capacity/evidence';
const compose = ['compose', '-p', project, '-f', 'backend/load/compose.026.yaml',
  '-f', 'backend/load/compose.026-generator.yaml', '-f', 'backend/load/compose.027.yaml'];
const template = 'aforo_national_test';

function docker(args, { log, env = process.env, input } = {}) {
  return new Promise((resolve, reject) => {
    const processHandle = spawn('docker', args, { env, windowsHide: true });
    let stdout = '', stderr = '';
    processHandle.stdout.on('data', data => { if (log) log.write(data); else stdout += data; });
    processHandle.stderr.on('data', data => { if (log) log.write(data); else stderr += data; });
    processHandle.stdin.on('error', reject);
    processHandle.stdin.end(input);
    processHandle.once('error', reject);
    processHandle.once('close', code => resolve({ code, stdout, stderr }));
  });
}

async function checked(args, options) {
  const result = await docker(args, options);
  if (result.code !== 0) throw new Error(result.stderr || `Docker salió con ${result.code}`);
  return result.stdout;
}

async function query(database, sql) {
  return checked([...compose, 'exec', '-T', 'postgres', 'psql', '-X', '-qAt', '-v', 'ON_ERROR_STOP=1',
    '-U', 'aforo_lab', '-d', database], { input: sql });
}

async function recordEnd(start, exitCode, fingerprint, invariants) {
  const after = JSON.parse(await query(start.database, fingerprint));
  await writeFile(join(evidence, start.runId + '.sql.txt'), await query(start.database, invariants));
  for (const replica of ['api-c1', 'api-c2']) {
    const copy = await docker([...compose, 'cp', `${replica}:/tmp/aforo-026-process.jsonl`,
      join(evidence, `${start.runId}.${replica}.jsonl`)]);
    if (copy.code !== 0) console.warn('Telemetría no disponible para', replica, start.runId);
  }
  await writeFile(join(evidence, start.runId + '.end.json'), JSON.stringify({ ...start, exitCode,
    endTime: new Date().toISOString(), after }, null, 2));
}

async function main() {
  await mkdir(evidence, { recursive: true });
  const fingerprint = await readFile(join(__dirname, 'fingerprint.sql'), 'utf8');
  const [mode, ...args] = process.argv.slice(2);
  if (mode === 'init') {
    await writeFile(join(evidence, 'stock-template.json'), await query(template, fingerprint));
    return;
  }
  const invariants = await readFile(join(__dirname, '../026/invariants.sql'), 'utf8');
  if (mode === 'collect') {
    const [id, summary, exitCode] = args;
    if (!/^prepare-p(?:20|15|10|7|5|3|2)-\d{13}$/.test(id) || !summary || !/^\d{1,3}$/.test(exitCode)) {
      throw new Error('Usar collect <ID preparado> <resumen JSON de k6> <código de salida>.');
    }
    const start = JSON.parse(await readFile(join(evidence, id + '.start.json'), 'utf8'));
    if (start.runId !== id || !/^aforo_027_prepare_p\d+_\d{13}_test$/.test(start.database)) {
      throw new Error('El registro inicial no corresponde a la fase.');
    }
    const raw = JSON.parse(await readFile(summary, 'utf8'));
    if (!raw.metrics || !Number.isFinite(raw.state?.testRunDurationMs)) throw new Error('Resumen de k6 inválido.');
    await writeFile(join(evidence, id + '.json'), JSON.stringify(raw, null, 2));
    await recordEnd({ ...start, generator: 'tunnel-host-to-verify' }, Number(exitCode), fingerprint, invariants);
    return;
  }
  if (!['local', 'stable', 'prepare'].includes(mode) || !args.length || args.some(pace => !['20', '15', '10', '7', '5', '3', '2'].includes(pace))) {
    throw new Error('Usar init, local, stable o prepare, con pausas de 20, 15, 10, 7, 5, 3 o 2 segundos.');
  }
  const baseline = JSON.parse(await readFile(join(evidence, 'stock-template.json'), 'utf8'));
  const batch = Date.now();
  for (const pace of args) {
    const runId = `${mode}-p${pace}-${batch}`;
    const database = `aforo_027_${mode}_p${pace}_${batch}_test`;
    await checked([...compose, 'exec', '-T', 'postgres', 'createdb', '-U', 'aforo_lab', '-T', template, database]);
    const stock = JSON.parse(await query(database, fingerprint));
    if (stock.stockHash !== baseline.stockHash || stock.sold !== 0 || stock.held !== 0) {
      throw new Error('La disponibilidad inicial difiere de la plantilla.');
    }
    const env = { ...process.env, AFORO_LAB_027_DB: database };
    await checked([...compose, '--profile', 'scaled', 'up', '-d', '--force-recreate', 'api-c1', 'api-c2', 'proxy-c'], { env });
    const startupSeconds = mode === 'stable' ? 35 : 0;
    const plannedSeconds = mode === 'stable' ? 120 : 60;
    const start = { runId, database, pace: Number(pace), stock, generator: mode === 'prepare' ? 'pending' : 'local-shared-host',
      startupSeconds, plannedSeconds,
      time: new Date().toISOString() };
    await writeFile(join(evidence, runId + '.start.json'), JSON.stringify(start, null, 2));
    console.log('Stock verificado', runId, stock.stockHash);
    if (mode === 'prepare') return;
    await new Promise(resolve => setTimeout(resolve, 5000));
    const logfile = createWriteStream(join(evidence, runId + '.log'));
    let sampling = false;
    const timer = setInterval(async () => {
      if (sampling) return;
      sampling = true;
      try {
        const sample = await checked(['stats', '--no-stream', '--format', '{{json .}}',
          `${project}-api-c1-1`, `${project}-api-c2-1`, `${project}-proxy-c-1`,
          `${project}-postgres-1`, `${project}-k6-${runId}`]);
        const data = sample.trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);
        await appendFile(join(evidence, runId + '.resources.jsonl'), JSON.stringify({ time: new Date().toISOString(), data }) + '\n');
      } catch { /* El contenedor de k6 puede estar terminando. */ }
      finally { sampling = false; }
    }, 10000);
    let result;
    try {
      result = await docker([...compose, 'run', '--rm', '--name', `${project}-k6-${runId}`,
        '-e', 'TARGET=proxy-c', '-e', 'AFORO_LAB_PHASE=027', '-e', 'VUS=5000', '-e', `DURATION=${plannedSeconds}s`,
        '-e', `START_SPREAD_SEC=${startupSeconds?30:20}`, '-e', `AFORO_LAB_STARTUP_SEC=${startupSeconds}`,
        '-e', `PACE_SEC=${pace}`, '-e', `RUN_ID=${runId}`,
        'k6', 'run', '--no-color', '/lab/traffic.js'], { env, log: logfile });
    } finally { clearInterval(timer); logfile.end(); }
    await recordEnd(start, result.code, fingerprint, invariants);
    console.log('Termina', runId, result.code);
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
