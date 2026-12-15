const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { performance, monitorEventLoopDelay } = require('node:perf_hooks');

const BACKEND_ROOT = path.resolve(__dirname, '..', '..', 'backend');
const { Pool } = require(path.join(BACKEND_ROOT, 'node_modules', 'pg'));
const { createCore } = require(path.join(BACKEND_ROOT, 'dist', 'core'));
const { httpServer } = require(path.join(BACKEND_ROOT, 'dist', 'http'));
const { spec } = require(path.join(BACKEND_ROOT, 'dist', 'openapi'));

const EVIDENCE_DIR = path.join(__dirname, 'evidencias');
fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://aforo:local-closure-test@127.0.0.1:55432/aforo_test';
const SECRET = 'aforo-039-diag-secret-32chars-only';
const OPERATOR_KEY = 'aforo-039-diag-op';

function createBarrier() {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  return { gate, release };
}

function httpPost(port, apiPath, bodyStr, headers, agent) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: apiPath,
        method: 'POST',
        agent,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(bodyStr),
          ...headers,
        },
      },
      (res) => {
        let data = '';
        res.setEncoding('utf8');
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          let json = {};
          try {
            json = JSON.parse(data);
          } catch {}
          resolve({ status: res.statusCode, body: json });
        });
      },
    );
    req.on('error', reject);
    req.write(bodyStr);
    req.end();
  });
}

(async () => {
  const schema = 'diag039_' + randomUUID().replaceAll('-', '').slice(0, 10);
  const management = new Pool({ connectionString: DATABASE_URL, max: 2 });
  const pool = new Pool({
    connectionString: DATABASE_URL,
    options: `-c search_path=${schema}`,
    max: 20,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
    statement_timeout: 15_000,
  });

  let server;
  const el = monitorEventLoopDelay({ resolution: 10 });
  el.enable();

  try {
    await management.query(`CREATE SCHEMA ${schema}`);
    await pool.query(fs.readFileSync(path.join(BACKEND_ROOT, 'schema.sql'), 'utf8').replace(/^\uFEFF/, ''));
    await pool.query(fs.readFileSync(path.join(BACKEND_ROOT, 'migrations', '013-mercado-pago-test.sql'), 'utf8'));

    const core = createCore(pool, SECRET, OPERATOR_KEY);
    server = httpServer(core, spec, { demoAuth: true });
    let serverRx = 0;
    let firstRx = null;
    let lastRx = null;
    server.on('request', (req) => {
      if (req.url === '/api/v1/reservations/hold') {
        serverRx++;
        const now = performance.now();
        if (firstRx === null) firstRx = now;
        lastRx = now;
      }
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', 4096, resolve));
    const port = server.address().port;
    const baseUrl = `http://127.0.0.1:${port}`;

    const mkTokens = async (n) => {
      const tokens = [];
      for (let i = 0; i < n; i += 50) {
        const batch = Array.from({ length: Math.min(50, n - i) }, async () => {
          const r = await fetch(`${baseUrl}/api/v1/identity/demo-session`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ role: 'FAN' }),
          });
          return (await r.json()).token;
        });
        tokens.push(...(await Promise.all(batch)));
      }
      return tokens;
    };

    const runVariant = async (label, useFetch) => {
      const eventId = `ev-${label}`;
      await pool.query('INSERT INTO catalog_events VALUES ($1,$2,$3)', [eventId, eventId, label]);
      await pool.query('INSERT INTO catalog_sectors VALUES ($1,$2,$3,$4)', [eventId, 'general', 'General', 8000]);
      await pool.query('INSERT INTO sector_inventory(event_id,sector_id,capacity) VALUES ($1,$2,$3)', [eventId, 'general', 100]);

      const tokens = await mkTokens(1000);
      serverRx = 0;
      firstRx = null;
      lastRx = null;
      el.reset();

      let maxPoolWaiting = 0;
      let maxPoolTotal = 0;
      const sampler = setInterval(() => {
        if (pool.waitingCount > maxPoolWaiting) maxPoolWaiting = pool.waitingCount;
        if (pool.totalCount > maxPoolTotal) maxPoolTotal = pool.totalCount;
      }, 20);

      const barrier = createBarrier();
      const agent = new http.Agent({ keepAlive: true, maxSockets: 1024 });
      const statusCounts = {};
      const clientErrorBreakdown = {};
      const bodyStr = JSON.stringify({ eventId, sectorId: 'general', quantity: 1 });
      const cpuStart = process.cpuUsage();
      const tStart = performance.now();

      const tasks = tokens.map(async (tok) => {
        await barrier.gate;
        try {
          let res;
          if (useFetch) {
            const r = await fetch(`${baseUrl}/api/v1/reservations/hold`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}`, 'Idempotency-Key': randomUUID() },
              body: bodyStr,
            });
            res = { status: r.status, body: await r.json().catch(() => ({})) };
          } else {
            res = await httpPost(port, '/api/v1/reservations/hold', bodyStr, {
              Authorization: `Bearer ${tok}`,
              'Idempotency-Key': randomUUID(),
            }, agent);
          }
          statusCounts[res.status] = (statusCounts[res.status] || 0) + 1;
        } catch (err) {
          const sig = `${err?.code || 'NO_CODE'}|${err?.cause?.code || 'NO_CAUSE'}|${(err?.cause?.message || err?.message || '').slice(0, 70)}`;
          clientErrorBreakdown[sig] = (clientErrorBreakdown[sig] || 0) + 1;
        }
      });

      barrier.release();
      await Promise.all(tasks);
      const totalMs = Math.round(performance.now() - tStart);
      const cpuUsed = process.cpuUsage(cpuStart);
      clearInterval(sampler);
      agent.destroy();

      return {
        label,
        sent: 1000,
        serverReceived: serverRx,
        neverReachedServer: 1000 - serverRx,
        serverRxSpreadMs: firstRx !== null && lastRx !== null ? Math.round(lastRx - firstRx) : 0,
        totalMs,
        statusCounts,
        clientErrorBreakdown,
        poolStats: { maxPoolTotal, maxPoolWaiting, finalTotal: pool.totalCount, finalIdle: pool.idleCount },
        eventLoopP99Ms: Number((el.percentile(99) / 1e6).toFixed(2)),
        cpuUserMs: Math.round(cpuUsed.user / 1000),
        cpuSystemMs: Math.round(cpuUsed.system / 1000),
        rssMB: Number((process.memoryUsage().rss / 1024 / 1024).toFixed(1)),
      };
    };

    const diagFetch = await runVariant('fetch-undici-default', true);
    const diagHttp = await runVariant('node-http-agent-1024', false);

    const out = { timestamp: new Date().toISOString(), diagFetch, diagHttp };
    fs.writeFileSync(path.join(EVIDENCE_DIR, 'diagnose-cp04.json'), JSON.stringify(out, null, 2));
    console.log(JSON.stringify(out, null, 2));
  } finally {
    el.disable();
    if (server) await new Promise((r) => server.close(r));
    await pool.end();
    await management.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => {});
    await management.end();
  }
})();
