'use strict';

const { fork } = require('node:child_process');
const { Worker } = require('node:worker_threads');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { Pool } = require('pg');

const SPEC039_DIR = process.env.SPEC039_DIR || '/spec039';
const OUT_FILE = process.env.OUT_FILE || '/spec040/evidencias/concurrency-v111-verify.json';
const BACKEND_DIST = process.env.BACKEND_DIST || '/app/backend/dist';
const SCHEMA_SQL_PATH = process.env.SCHEMA_SQL_PATH || '/app/backend/schema.sql';
const MIGRATION_SQL_PATH = process.env.MIGRATION_SQL_PATH || '/app/backend/migrations/013-mercado-pago-test.sql';
const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://aforo:local-closure-test@postgres:5432/aforo_test';
const REDIS_URL = process.env.REDIS_URL || 'redis://redis:6379';
const SECRET = 'aforo-040-release-candidate-secret-32c';
const OPERATOR_KEY = 'aforo-040-operator-key';
const REPLICA_PORTS = [4201, 4202, 4203, 4204];
const LOAD_WORKERS = 4;

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

async function runSqlInvariants(pool) {
  const [oversold, negative, holdsMismatch, soldMismatch, dupPayments, ticketCheck, dupAdm, admCheck] = await Promise.all([
    pool.query('SELECT count(*)::int AS n FROM sector_inventory WHERE sold_count + active_holds_count > capacity'),
    pool.query('SELECT count(*)::int AS n FROM sector_inventory WHERE sold_count < 0 OR active_holds_count < 0'),
    pool.query(`SELECT count(*)::int AS n FROM sector_inventory i
      WHERE i.active_holds_count <> COALESCE((SELECT sum(r.quantity) FROM reservations r
        WHERE r.event_id=i.event_id AND r.sector_id=i.sector_id AND r.status='PENDING_PAYMENT'),0)`),
    pool.query(`SELECT count(*)::int AS n FROM sector_inventory i
      WHERE i.sold_count <> COALESCE((SELECT sum(r.quantity) FROM reservations r
        WHERE r.event_id=i.event_id AND r.sector_id=i.sector_id AND r.status='CONFIRMED'),0)`),
    pool.query('SELECT count(*)::int AS n FROM (SELECT reservation_id FROM payments GROUP BY reservation_id HAVING count(*) > 1) t'),
    pool.query(`SELECT
      (SELECT COALESCE(sum(quantity),0)::int FROM reservations WHERE status='CONFIRMED') AS confirmed_qty,
      (SELECT count(*)::int FROM tickets) AS issued_tickets`),
    pool.query('SELECT count(*)::int AS n FROM (SELECT ticket_id FROM access_admissions GROUP BY ticket_id HAVING count(*) > 1) t'),
    pool.query(`SELECT
      (SELECT count(*)::int FROM access_admissions) AS admissions,
      (SELECT count(*)::int FROM access_attempts WHERE admitted = true) AS admitted_attempts`),
  ]);

  const inv = {
    oversoldSectors: oversold.rows[0].n,
    negativeInventorySectors: negative.rows[0].n,
    holdsCountMismatch: holdsMismatch.rows[0].n,
    soldCountMismatch: soldMismatch.rows[0].n,
    duplicatePaymentsPerReservation: dupPayments.rows[0].n,
    confirmedQtyVsIssuedTickets: ticketCheck.rows[0].confirmed_qty === ticketCheck.rows[0].issued_tickets,
    duplicateAdmissionsPerTicket: dupAdm.rows[0].n,
    admissionsVsAdmittedAttempts: admCheck.rows[0].admissions === admCheck.rows[0].admitted_attempts,
  };
  const allPassed =
    inv.oversoldSectors === 0 &&
    inv.negativeInventorySectors === 0 &&
    inv.holdsCountMismatch === 0 &&
    inv.soldCountMismatch === 0 &&
    inv.duplicatePaymentsPerReservation === 0 &&
    inv.confirmedQtyVsIssuedTickets &&
    inv.duplicateAdmissionsPerTicket === 0 &&
    inv.admissionsVsAdmittedAttempts;
  return { allPassed, ...inv };
}

async function spawnReplicas(schema) {
  const children = [];
  for (const port of REPLICA_PORTS) {
    const child = fork(path.join(SPEC039_DIR, 'replica-server.cjs'), [], {
      env: {
        ...process.env,
        BACKEND_DIST,
        REPLICA_PORT: String(port),
        PG_SCHEMA: schema,
        DATABASE_URL,
        REDIS_URL,
        AFORO_SECRET: SECRET,
        AFORO_OPERATOR_KEY: OPERATOR_KEY,
        PG_POOL_MAX: '20',
      },
      stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
    });
    await new Promise((resolve, reject) => {
      child.once('message', (m) => (m?.type === 'ready' ? resolve() : null));
      child.once('exit', (code) => reject(new Error(`Replica ${port} exited with ${code}`)));
    });
    children.push(child);
  }
  return children;
}

async function resetReplicaStats(replicas) {
  await Promise.all(
    replicas.map(
      (c) =>
        new Promise((resolve) => {
          const onMsg = (m) => {
            if (m?.type === 'reset_ok') {
              c.off('message', onMsg);
              resolve();
            }
          };
          c.on('message', onMsg);
          c.send({ type: 'reset' });
        }),
    ),
  );
}

async function collectReplicaStats(replicas) {
  return Promise.all(
    replicas.map(
      (c) =>
        new Promise((resolve) => {
          const onMsg = (m) => {
            if (m?.type === 'stats') {
              c.off('message', onMsg);
              resolve(m);
            }
          };
          c.on('message', onMsg);
          c.send({ type: 'stats' });
        }),
    ),
  );
}

async function runDistributedBurst(replicas, allTasks) {
  await resetReplicaStats(replicas);
  const barrierBuf = new SharedArrayBuffer(4);
  const barrier = new Int32Array(barrierBuf);
  const workerCount = Math.min(LOAD_WORKERS, Math.max(1, allTasks.length));
  const chunkSize = Math.ceil(allTasks.length / workerCount);

  let armed = 0;
  const workers = [];
  const donePromises = [];
  let resolveAllArmed;
  const allArmed = new Promise((r) => {
    resolveAllArmed = r;
  });

  for (let i = 0; i < workerCount; i++) {
    const slice = allTasks.slice(i * chunkSize, (i + 1) * chunkSize);
    if (!slice.length) continue;
    const w = new Worker(path.join(SPEC039_DIR, 'worker-load.cjs'), {
      workerData: {
        barrierBuf,
        ports: REPLICA_PORTS,
        tasks: slice,
        mode: 'burst',
        durationMs: 0,
      },
    });
    workers.push(w);
    donePromises.push(
      new Promise((resolve, reject) => {
        w.on('message', (msg) => {
          if (msg.type === 'armed') {
            armed++;
            if (armed === workers.length) resolveAllArmed();
          } else if (msg.type === 'done') {
            resolve(msg);
          }
        });
        w.on('error', reject);
      }),
    );
  }

  await allArmed;
  const t0 = performance.now();
  Atomics.store(barrier, 0, 1);
  Atomics.notify(barrier, 0);

  const workerResults = await Promise.all(donePromises);
  const totalMs = performance.now() - t0;
  const replicaStats = await collectReplicaStats(replicas);

  const latencies = [];
  const statusCounts = {};
  const errorCodes = {};
  let firstTx = Infinity;
  let lastTx = 0;

  for (const r of workerResults) {
    for (const v of r.latencies) latencies.push(v);
    for (const [k, v] of Object.entries(r.statusCounts)) statusCounts[k] = (statusCounts[k] || 0) + v;
    for (const [k, v] of Object.entries(r.errorCodes)) errorCodes[k] = (errorCodes[k] || 0) + v;
    if (r.firstTx && r.firstTx < firstTx) firstTx = r.firstTx;
    if (r.lastTx && r.lastTx > lastTx) lastTx = r.lastTx;
  }

  const rxTotal = replicaStats.reduce((s, r) => s + r.rxCount, 0);
  const firstRx = Math.min(...replicaStats.map((r) => r.firstRx ?? Infinity));
  const lastRx = Math.max(...replicaStats.map((r) => r.lastRx ?? 0));
  latencies.sort((a, b) => a - b);

  const ok200 = statusCounts['200'] || 0;
  const business409 = errorCodes['SECTOR_CAPACITY_EXCEEDED'] || 0;
  const technicalErrors = Object.entries(statusCounts).reduce((acc, [st, cnt]) => {
    if (st === '200') return acc;
    if (st === '409') return acc + Math.max(0, cnt - business409);
    return acc + cnt;
  }, 0);

  return {
    requests: latencies.length,
    serverReceived: rxTotal,
    txSpreadMs: firstTx < Infinity ? Math.max(0, lastTx - firstTx) : 0,
    rxSpreadMs: firstRx < Infinity ? Math.max(0, lastRx - firstRx) : 0,
    durationMs: Math.round(totalMs),
    throughputReqPerSec: totalMs > 0 ? Number(((latencies.length / totalMs) * 1000).toFixed(2)) : 0,
    p50Ms: percentile(latencies, 50),
    p95Ms: percentile(latencies, 95),
    p99Ms: percentile(latencies, 99),
    ok200,
    expectedBusinessRejections409: business409,
    technicalErrors,
    statusCounts,
    errorCodes,
  };
}

(async () => {
  const schema = 'exp040_' + randomUUID().replaceAll('-', '').slice(0, 10);
  const management = new Pool({ connectionString: DATABASE_URL, max: 2 });
  const pool = new Pool({ connectionString: DATABASE_URL, options: `-c search_path=${schema}`, max: 8 });
  let replicas = [];
  const report = {
    generatedAt: new Date().toISOString(),
    candidateImage: 'aforo-api-core:v1.1.1',
    auditNote: 'Revalidacion critica post-reorganizacion y endurecimiento atomico de Reservations.hold() (Fase 040)',
    environment: {
      os: `${os.platform()} ${os.release()} (${os.arch()})`,
      nodeVersion: process.version,
      cpus: os.cpus().length,
      replicas: REPLICA_PORTS.length,
      pgPoolPerReplica: 20,
      loadWorkers: LOAD_WORKERS,
      isolatedSchema: schema,
    },
    scenarios: {},
  };

  try {
    await management.query(`CREATE SCHEMA ${schema}`);
    await pool.query(fs.readFileSync(SCHEMA_SQL_PATH, 'utf8').replace(/^\uFEFF/, ''));
    await pool.query(fs.readFileSync(MIGRATION_SQL_PATH, 'utf8'));
    replicas = await spawnReplicas(schema);

    const getToken = async (idx) => {
      const port = REPLICA_PORTS[idx % REPLICA_PORTS.length];
      const r = await fetch(`http://127.0.0.1:${port}/api/v1/identity/demo-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'FAN' }),
      });
      return (await r.json()).token;
    };

    const buyerTokens = [];
    for (let i = 0; i < 5000; i += 100) {
      buyerTokens.push(...(await Promise.all(Array.from({ length: 100 }, (_, j) => getToken(i + j)))));
    }

    const createEvent = async (eventId, capacity) => {
      await pool.query('INSERT INTO catalog_events VALUES ($1,$2,$3)', [eventId, eventId, `Evento ${eventId}`]);
      await pool.query('INSERT INTO catalog_sectors VALUES ($1,$2,$3,$4)', [eventId, 'general', 'General', 8500]);
      await pool.query('INSERT INTO sector_inventory(event_id,sector_id,capacity) VALUES ($1,$2,$3)', [eventId, 'general', capacity]);
    };

    // Scenario A: 5,000 concurrent catalog reads
    {
      const tasks = Array.from({ length: 5000 }, () => ({
        kind: 'catalog',
        method: 'GET',
        path: '/api/v1/catalog/events',
        headers: { 'Accept-Encoding': 'gzip' },
      }));
      const r = await runDistributedBurst(replicas, tasks);
      assert.equal(r.ok200, 5000);
      assert.equal(r.technicalErrors, 0);
      report.scenarios.A_5000_catalog = r;
      console.error(`[040 A] ok200=${r.ok200}/5000 techErr=${r.technicalErrors} rps=${r.throughputReqPerSec} p95=${r.p95Ms}ms`);
    }

    // Scenario B: 5,000 simultaneous holds for 500 seats
    {
      const eventId = `ev-040-B-${randomUUID().slice(0, 6)}`;
      await createEvent(eventId, 500);
      const bodyStr = JSON.stringify({ eventId, sectorId: 'general', quantity: 1 });
      const tasks = Array.from({ length: 5000 }, (_, i) => ({
        kind: 'hold',
        method: 'POST',
        path: '/api/v1/reservations/hold',
        headers: { Authorization: `Bearer ${buyerTokens[i]}` },
        addIdempotency: true,
        bodyStr,
      }));
      const r = await runDistributedBurst(replicas, tasks);
      const sql = await runSqlInvariants(pool);
      assert.equal(r.ok200, 500);
      assert.equal(r.expectedBusinessRejections409, 4500);
      assert.equal(r.technicalErrors, 0);
      assert.equal(sql.allPassed, true);
      report.scenarios.B_5000_for_500 = { ...r, sqlPassed: sql.allPassed };
      console.error(`[040 B] ok200=${r.ok200}/500 409=${r.expectedBusinessRejections409}/4500 techErr=${r.technicalErrors} p95=${r.p95Ms}ms`);
    }

    // Scenario C: 5,000 simultaneous holds for 1 last ticket
    {
      const eventId = `ev-040-C-${randomUUID().slice(0, 6)}`;
      await createEvent(eventId, 1);
      const bodyStr = JSON.stringify({ eventId, sectorId: 'general', quantity: 1 });
      const tasks = Array.from({ length: 5000 }, (_, i) => ({
        kind: 'hold',
        method: 'POST',
        path: '/api/v1/reservations/hold',
        headers: { Authorization: `Bearer ${buyerTokens[i]}` },
        addIdempotency: true,
        bodyStr,
      }));
      const r = await runDistributedBurst(replicas, tasks);
      const sql = await runSqlInvariants(pool);
      assert.equal(r.ok200, 1);
      assert.equal(r.expectedBusinessRejections409, 4999);
      assert.equal(r.technicalErrors, 0);
      assert.equal(sql.allPassed, true);
      report.scenarios.C_5000_for_1 = { ...r, sqlPassed: sql.allPassed };
      console.error(`[040 C] ok200=${r.ok200}/1 409=${r.expectedBusinessRejections409}/4999 techErr=${r.technicalErrors} p95=${r.p95Ms}ms`);
    }

    report.finalSqlAudit = await runSqlInvariants(pool);
    assert.equal(report.finalSqlAudit.allPassed, true);

    fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
    fs.writeFileSync(OUT_FILE, JSON.stringify(report, null, 2) + '\n', 'utf8');
    console.log(JSON.stringify(report, null, 2));
  } finally {
    for (const c of replicas) c.send({ type: 'shutdown' });
    await new Promise((r) => setTimeout(r, 400));
    await pool.end();
    await management.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => {});
    await management.end();
  }
})();
