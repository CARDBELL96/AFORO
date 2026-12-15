const { fork } = require('node:child_process');
const { Worker } = require('node:worker_threads');
const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');
const { Pool } = require('pg');

const EXP_DIR = __dirname;
const EVIDENCE_DIR = path.join(EXP_DIR, 'evidencias');
fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

const BACKEND_DIST = process.env.BACKEND_DIST || '/app/dist';
const SCHEMA_SQL_PATH = process.env.SCHEMA_SQL_PATH || '/backend/schema.sql';
const MIGRATION_SQL_PATH = process.env.MIGRATION_SQL_PATH || '/backend/migrations/013-mercado-pago-test.sql';
const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://aforo:local-closure-test@postgres:5432/aforo_test';
const REDIS_URL = process.env.REDIS_URL || 'redis://redis:6379';
const SECRET = 'aforo-039-5000-concurrent-secret-32chars';
const OPERATOR_KEY = 'aforo-039-operator-key';
const REPLICA_PORTS = [4101, 4102, 4103, 4104];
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
    const child = fork(path.join(EXP_DIR, 'replica-server.cjs'), [], {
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
      child.once('exit', (code) => reject(new Error(`Replica ${port} salió con código ${code}`)));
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

async function runDistributedBurst(replicas, allTasks, options = {}) {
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
    const w = new Worker(path.join(EXP_DIR, 'worker-load.cjs'), {
      workerData: {
        barrierBuf,
        ports: REPLICA_PORTS,
        tasks: slice,
        mode: options.mode || 'burst',
        durationMs: options.durationMs || 0,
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
  const startPerf = performance.now();
  Atomics.store(barrier, 0, 1);
  Atomics.notify(barrier, 0);

  const workerResults = await Promise.all(donePromises);
  const totalMs = performance.now() - startPerf;
  const replicaStats = await collectReplicaStats(replicas);

  const latencies = [];
  const statusCounts = {};
  const errorCodes = {};
  const kindCounts = {};
  let firstTx = Infinity;
  let lastTx = 0;

  for (const r of workerResults) {
    for (const l of r.latencies) latencies.push(l);
    for (const [k, v] of Object.entries(r.statusCounts)) statusCounts[k] = (statusCounts[k] || 0) + v;
    for (const [k, v] of Object.entries(r.errorCodes)) errorCodes[k] = (errorCodes[k] || 0) + v;
    for (const [k, v] of Object.entries(r.kindCounts)) kindCounts[k] = (kindCounts[k] || 0) + v;
    if (r.firstTx && r.firstTx < firstTx) firstTx = r.firstTx;
    if (r.lastTx && r.lastTx > lastTx) lastTx = r.lastTx;
  }

  const rxTotal = replicaStats.reduce((s, r) => s + r.rxCount, 0);
  const firstRx = Math.min(...replicaStats.map((r) => r.firstRx ?? Infinity));
  const lastRx = Math.max(...replicaStats.map((r) => r.lastRx ?? 0));
  const maxPoolWaiting = Math.max(...replicaStats.map((r) => r.maxPoolWaiting));
  const maxEventLoopP99Ms = Math.max(...replicaStats.map((r) => r.eventLoopP99Ms));
  const totalRssMB = Number(replicaStats.reduce((s, r) => s + r.rssMB, 0).toFixed(1));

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
    maxMs: latencies.length ? Number(latencies[latencies.length - 1].toFixed(2)) : 0,
    ok200,
    expectedBusinessRejections409: business409,
    technicalErrors,
    statusCounts,
    errorCodes,
    kindCounts,
    replicas: {
      count: REPLICA_PORTS.length,
      perReplicaRx: replicaStats.map((r) => r.rxCount),
      maxPoolWaiting,
      maxEventLoopP99Ms,
      totalRssMB,
    },
  };
}

(async () => {
  const schema = 'exp039_' + randomUUID().replaceAll('-', '').slice(0, 10);
  const management = new Pool({ connectionString: DATABASE_URL, max: 2 });
  const pool = new Pool({ connectionString: DATABASE_URL, options: `-c search_path=${schema}`, max: 8 });

  let replicas = [];
  const report = {
    generatedAt: new Date().toISOString(),
    environment: {
      os: `${os.platform()} ${os.release()} (${os.arch()})`,
      nodeVersion: process.version,
      cpus: os.cpus().length,
      totalMemGB: Number((os.totalmem() / 1024 ** 3).toFixed(2)),
      replicas: REPLICA_PORTS.length,
      pgPoolPerReplica: 20,
      pgTotalMaxConnections: REPLICA_PORTS.length * 20,
      loadWorkers: LOAD_WORKERS,
      isolatedSchema: schema,
    },
    progressive: [],
    scenarios: { A: [], B: [], C: [], D: null, E: null },
  };

  try {
    await management.query(`CREATE SCHEMA ${schema}`);
    await pool.query(fs.readFileSync(SCHEMA_SQL_PATH, 'utf8').replace(/^\uFEFF/, ''));
    await pool.query(fs.readFileSync(MIGRATION_SQL_PATH, 'utf8'));

    replicas = await spawnReplicas(schema);

    // Pre-generar 5.000 tokens de compradores reales vía endpoint de sesiones (reutilizados en escenarios de eventos distintos)
    const getToken = async (role = 'FAN', idx = 0) => {
      const port = REPLICA_PORTS[idx % REPLICA_PORTS.length];
      const r = await fetch(`http://127.0.0.1:${port}/api/v1/identity/demo-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(role === 'GATE_OPERATOR' ? { role, operatorKey: OPERATOR_KEY } : { role }),
      });
      return (await r.json()).token;
    };

    const buyerTokens = [];
    for (let i = 0; i < 5000; i += 100) {
      const batch = Array.from({ length: 100 }, (_, j) => getToken('FAN', i + j));
      buyerTokens.push(...(await Promise.all(batch)));
    }
    const operatorToken = await getToken('GATE_OPERATOR', 0);

    const createEvent = async (eventId, capacity) => {
      await pool.query('INSERT INTO catalog_events VALUES ($1,$2,$3)', [eventId, eventId, `Evento ${eventId}`]);
      await pool.query('INSERT INTO catalog_sectors VALUES ($1,$2,$3,$4)', [eventId, 'general', 'General', 8500]);
      await pool.query('INSERT INTO sector_inventory(event_id,sector_id,capacity) VALUES ($1,$2,$3)', [eventId, 'general', capacity]);
    };

    const runHoldScenario = async (label, totalReqs, capacity) => {
      const eventId = `ev-${label}-${randomUUID().slice(0, 6)}`;
      await createEvent(eventId, capacity);
      const bodyStr = JSON.stringify({ eventId, sectorId: 'general', quantity: 1 });
      const tasks = Array.from({ length: totalReqs }, (_, i) => ({
        kind: 'hold',
        method: 'POST',
        path: '/api/v1/reservations/hold',
        headers: { Authorization: `Bearer ${buyerTokens[i]}` },
        addIdempotency: true,
        bodyStr,
      }));
      const res = await runDistributedBurst(replicas, tasks);
      const { rows: [inv] } = await pool.query(
        'SELECT capacity, sold_count, active_holds_count FROM sector_inventory WHERE event_id=$1 AND sector_id=$2',
        [eventId, 'general'],
      );
      const sql = await runSqlInvariants(pool);
      assert.equal(sql.allPassed, true, `${label}: violación de invariantes SQL`);
      assert.ok(res.ok200 <= capacity, `${label}: SOBREVENTA (${res.ok200} > ${capacity})`);
      return { label, targetRequests: totalReqs, capacity, finalInventory: inv, sqlPassed: sql.allPassed, ...res };
    };

    // 1. Validación progresiva: 100, 500, 1.000, 2.500, 5.000
    for (const [reqs, cap] of [
      [100, 10],
      [500, 50],
      [1000, 100],
      [2500, 250],
      [5000, 500],
    ]) {
      const r = await runHoldScenario(`prog-${reqs}`, reqs, cap);
      report.progressive.push(r);
      console.error(`[PROG ${reqs}] ok200=${r.ok200}/${cap} 409=${r.expectedBusinessRejections409} techErr=${r.technicalErrors} p95=${r.p95Ms}ms dur=${r.durationMs}ms`);
    }

    // 2. Escenario A (3 repeticiones): 5.000 lecturas concurrentes del catálogo
    for (let run = 1; run <= 3; run++) {
      const tasks = Array.from({ length: 5000 }, () => ({
        kind: 'catalog',
        method: 'GET',
        path: '/api/v1/catalog/events',
        headers: { 'Accept-Encoding': 'gzip' },
      }));
      const r = await runDistributedBurst(replicas, tasks);
      report.scenarios.A.push({ run, ...r });
      console.error(`[ESC A #${run}] ok200=${r.ok200}/5000 techErr=${r.technicalErrors} rps=${r.throughputReqPerSec} p95=${r.p95Ms}ms`);
    }

    // 3. Escenario B (3 repeticiones): 5.000 reservas sobre 500 entradas
    for (let run = 1; run <= 3; run++) {
      const r = await runHoldScenario(`esc-B-run${run}`, 5000, 500);
      report.scenarios.B.push({ run, ...r });
      console.error(`[ESC B #${run}] ok200=${r.ok200}/500 409=${r.expectedBusinessRejections409}/4500 techErr=${r.technicalErrors} p95=${r.p95Ms}ms`);
    }

    // 4. Escenario C (3 repeticiones): 5.000 reservas compitiendo por 1 única entrada
    for (let run = 1; run <= 3; run++) {
      const r = await runHoldScenario(`esc-C-run${run}`, 5000, 1);
      report.scenarios.C.push({ run, ...r });
      console.error(`[ESC C #${run}] ok200=${r.ok200}/1 409=${r.expectedBusinessRejections409}/4999 techErr=${r.technicalErrors} p95=${r.p95Ms}ms`);
    }

    // 5. Escenario D: 5.000 operaciones mixtas concurrentes (3.500 catálogo + 1.200 reservas sobre 200 cupos + 200 pagos DEMO + 100 escaneos QR)
    {
      const evMixed = `ev-esc-D-${randomUUID().slice(0, 6)}`;
      await createEvent(evMixed, 200);

      // Preparar 200 reservas previas en un evento auxiliar para pagarlas concurrentemente durante D, y 1 boleto firmado para 100 escaneos simultáneos
      const evPay = `ev-esc-D-pay-${randomUUID().slice(0, 6)}`;
      await createEvent(evPay, 205);
      const preHolds = [];
      for (let i = 0; i < 201; i++) {
        const port = REPLICA_PORTS[i % REPLICA_PORTS.length];
        const r = await fetch(`http://127.0.0.1:${port}/api/v1/reservations/hold`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${buyerTokens[i]}`, 'Idempotency-Key': randomUUID() },
          body: JSON.stringify({ eventId: evPay, sectorId: 'general', quantity: 1 }),
        });
        preHolds.push({ token: buyerTokens[i], hold: await r.json() });
      }
      // Confirmar 1 para obtener un QR Ed25519 real para los 100 escaneos concurrentes
      const firstPaid = await (
        await fetch(`http://127.0.0.1:${REPLICA_PORTS[0]}/api/v1/payments/demo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${preHolds[200].token}`, 'Idempotency-Key': randomUUID() },
          body: JSON.stringify({ reservationId: preHolds[200].hold.id, method: 'card' }),
        })
      ).json();
      const qrToken = firstPaid.tickets[0].token;

      const mixedTasks = [];
      for (let i = 0; i < 3500; i++) {
        mixedTasks.push({ kind: 'catalog', method: 'GET', path: '/api/v1/catalog/events', headers: { 'Accept-Encoding': 'gzip' } });
      }
      const holdBody = JSON.stringify({ eventId: evMixed, sectorId: 'general', quantity: 1 });
      for (let i = 0; i < 1200; i++) {
        mixedTasks.push({
          kind: 'hold',
          method: 'POST',
          path: '/api/v1/reservations/hold',
          headers: { Authorization: `Bearer ${buyerTokens[500 + i]}` },
          addIdempotency: true,
          bodyStr: holdBody,
        });
      }
      for (let i = 0; i < 200; i++) {
        mixedTasks.push({
          kind: 'payment',
          method: 'POST',
          path: '/api/v1/payments/demo',
          headers: { Authorization: `Bearer ${preHolds[i].token}` },
          addIdempotency: true,
          bodyStr: JSON.stringify({ reservationId: preHolds[i].hold.id, method: i % 2 === 0 ? 'card' : 'yape' }),
        });
      }
      for (let i = 0; i < 100; i++) {
        mixedTasks.push({
          kind: 'scan',
          method: 'POST',
          path: '/api/v1/access/validate-entry',
          headers: { Authorization: `Bearer ${operatorToken}` },
          bodyStr: JSON.stringify({ token: qrToken, attemptId: randomUUID() }),
        });
      }
      // Intercalar deterministamente para carga mixta real
      mixedTasks.sort((_, __) => 0.5 - Math.random());

      const r = await runDistributedBurst(replicas, mixedTasks);
      const sql = await runSqlInvariants(pool);
      assert.equal(sql.allPassed, true, 'Escenario D: violación de invariantes SQL');
      report.scenarios.D = { sqlPassed: sql.allPassed, ...r };
      console.error(`[ESC D MIXED] reqs=${r.requests} ok200=${r.ok200} 409=${r.expectedBusinessRejections409} techErr=${r.technicalErrors} p95=${r.p95Ms}ms`);
    }

    // 6. Escenario E: Carga sostenida 15s (200 flujos concurrentes entre 4 workers: 80% catálogo + 20% reservas sobre 300 cupos)
    {
      const evSust = `ev-esc-E-${randomUUID().slice(0, 6)}`;
      await createEvent(evSust, 300);
      const bodyStr = JSON.stringify({ eventId: evSust, sectorId: 'general', quantity: 1 });
      const sustTasks = Array.from({ length: 200 }, (_, i) => ({ token: buyerTokens[2000 + i], bodyStr }));
      const r = await runDistributedBurst(replicas, sustTasks, { mode: 'sustained', durationMs: 15_000 });
      const sql = await runSqlInvariants(pool);
      assert.equal(sql.allPassed, true, 'Escenario E: violación de invariantes SQL');
      report.scenarios.E = { sustainedWorkers: 200, targetDurationMs: 15_000, sqlPassed: sql.allPassed, ...r };
      console.error(`[ESC E SUSTAINED 15s] reqs=${r.requests} rps=${r.throughputReqPerSec} techErr=${r.technicalErrors} p95=${r.p95Ms}ms`);
    }

    report.finalSqlAudit = await runSqlInvariants(pool);
    assert.equal(report.finalSqlAudit.allPassed, true);

    fs.writeFileSync(path.join(EVIDENCE_DIR, 'benchmark-5000-report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ ok: true, reportPath: 'specs/039-concurrent-capacity-validation/evidencias/benchmark-5000-report.json', finalSqlAudit: report.finalSqlAudit }, null, 2));
  } finally {
    for (const c of replicas) c.send({ type: 'shutdown' });
    await new Promise((r) => setTimeout(r, 400));
    await pool.end();
    await management.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => {});
    await management.end();
  }
})();
