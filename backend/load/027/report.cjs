const { readdir, readFile, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const root = 'specs/027-sustained-capacity/evidence';

async function main() {
  const filenames = await readdir(root);
  const rows = [];
  const invariants = [];
  const counts = ['events', 'buyers', 'invalid_inventory', 'duplicate_payments', 'duplicate_issuance',
    'duplicate_admission', 'wrong_wallet_owner', 'inconsistent_holds', 'confirmed_without_payment',
    'orphan_or_invalid_ticket', 'pending_outbox'];
  for (const name of filenames.filter(file => file.endsWith('.end.json'))) {
    const run = JSON.parse(await readFile(join(root, name), 'utf8'));
    const raw = filenames.includes(run.runId + '.json')
      ? JSON.parse(await readFile(join(root, run.runId + '.json'), 'utf8')) : undefined;
    const metric = (key, field) => raw?.metrics[key]?.values[field] ?? null;
    const errorRate = metric('technical', 'rate');
    const steadyRate = metric('steady_technical', 'rate');
    const jsonLines = async suffix => {
      const path = run.runId + suffix;
      return filenames.includes(path) ? (await readFile(join(root, path), 'utf8')).trim().split(/\r?\n/).filter(Boolean).map(JSON.parse) : [];
    };
    const containers = (await jsonLines('.resources.jsonl')).flatMap(row => row.data);
    const processSamples = [...await jsonLines('.api-c1.jsonl'), ...await jsonLines('.api-c2.jsonl')];
    const peak = values => values.length ? Math.max(...values) : null;
    const cpu = needle => peak(containers.filter(item => item.Name.includes(needle)).map(item => parseFloat(item.CPUPerc)).filter(Number.isFinite));
    const sql = await readFile(join(root, run.runId + '.sql.txt'), 'utf8');
    const values = sql.split(/\r?\n/).filter(line => /^\d+$/.test(line)).map(Number);
    if (values.length !== counts.length) throw new Error('Salida de integridad incompleta: ' + run.runId);
    invariants.push({ scenario: run.runId, ...Object.fromEntries(counts.map((key, i) => [key, values[i]])) });
    rows.push({ scenario: run.runId, generator: run.generator, pace_s: run.pace, exit_code: run.exitCode,
      initial_stock: run.stock.capacity, stock_hash: run.stock.stockHash, sold_after: run.after.sold,
      vus: metric('vus', 'max'), requests: metric('http_reqs', 'count'), rps: metric('http_reqs', 'rate'),
      read_p95_ms: metric('read_ms', 'p(95)'), write_p95_ms: metric('transaction_ms', 'p(95)'),
      technical_pct: errorRate === null ? null : errorRate * 100,
      limited: metric('rate_limits', 'count'), functional_rejections: metric('commercial', 'count'),
      payments: metric('demo_payments_ok', 'count'), duration_s: raw ? raw.state.testRunDurationMs / 1000 : null,
      startup_s: run.startupSeconds ?? 0, stable_requests: metric('steady_requests', 'count'),
      stable_read_p95_ms: metric('steady_read_ms', 'p(95)'), stable_write_p95_ms: metric('steady_transaction_ms', 'p(95)'),
      stable_error_pct: steadyRate === null ? null : steadyRate * 100,
      generator_peak_cpu_pct: cpu('-k6-'), proxy_peak_cpu_pct: cpu('-proxy-c-'),
      api_peak_active_requests: peak(processSamples.map(item => item.maxActive)),
      pg_pool_peak_waiting: peak(processSamples.flatMap(item => item.pools.map(pool => pool.waiting))) });
  }
  if (!rows.length) throw new Error('No hay escenarios finalizados.');
  rows.sort((a, b) => b.pace_s - a.pace_s);
  const keys = Object.keys(rows[0]);
  await writeFile(join(root, 'matrix.json'), JSON.stringify(rows, null, 2) + '\n');
  await writeFile(join(root, 'integrity.json'), JSON.stringify(invariants, null, 2) + '\n');
  await writeFile(join(root, 'matrix.csv'), keys.join(',') + '\n' + rows.map(row => keys.map(key => {
    const value = row[key];
    return typeof value === 'number' ? Number(value.toFixed(4)) : value ?? '';
  }).join(',')).join('\n') + '\n');
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
