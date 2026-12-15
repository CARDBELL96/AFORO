const { randomUUID } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');
const { performance } = require('node:perf_hooks');

const BACKEND_ROOT = path.resolve(__dirname, '..', '..', 'backend');
const { Pool } = require(path.join(BACKEND_ROOT, 'node_modules', 'pg'));
const { createCore } = require(path.join(BACKEND_ROOT, 'dist', 'core'));
const { httpServer } = require(path.join(BACKEND_ROOT, 'dist', 'http'));
const { spec } = require(path.join(BACKEND_ROOT, 'dist', 'openapi'));
const { RedisCatalogCache } = require(path.join(BACKEND_ROOT, 'dist', 'modules', 'catalog', 'infrastructure', 'redis'));

const EVIDENCE_DIR = path.join(__dirname, 'evidencias');
fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://aforo:local-closure-test@127.0.0.1:55432/aforo_test';
const REDIS_URL = process.env.REDIS_URL || 'redis://127.0.0.1:56379';
const SECRET = 'aforo-038-academic-concurrency-secret-32chars';
const OPERATOR_KEY = 'aforo-038-operator-key';

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Number(sorted[idx].toFixed(2));
}

function summarizeLatencies(latencies, totalMs) {
  const sorted = [...latencies].sort((a, b) => a - b);
  return {
    durationMs: Math.round(totalMs),
    throughputReqPerSec: totalMs > 0 ? Number(((latencies.length / totalMs) * 1000).toFixed(2)) : 0,
    p50Ms: percentile(sorted, 50),
    p95Ms: percentile(sorted, 95),
    p99Ms: percentile(sorted, 99),
    maxMs: sorted.length ? Number(sorted[sorted.length - 1].toFixed(2)) : 0,
  };
}

/**
 * Barrera real de sincronización: todas las promesas esperan la liberación simultánea
 * de la misma compuerta antes de disparar su solicitud HTTP.
 */
function createBarrier() {
  let release;
  const gate = new Promise((resolve) => {
    release = resolve;
  });
  return { gate, release };
}

async function runSqlInvariants(pool) {
  const [oversold, negative, holdsMismatch, soldMismatch, dupPayments, ticketCountCheck, dupAdmissions, admMismatch] =
    await Promise.all([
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

  const invariants = {
    oversoldSectors: oversold.rows[0].n,
    negativeInventorySectors: negative.rows[0].n,
    holdsCountMismatch: holdsMismatch.rows[0].n,
    soldCountMismatch: soldMismatch.rows[0].n,
    duplicatePaymentsPerReservation: dupPayments.rows[0].n,
    confirmedQtyVsIssuedTickets: {
      confirmedQty: ticketCountCheck.rows[0].confirmed_qty,
      issuedTickets: ticketCountCheck.rows[0].issued_tickets,
      consistent: ticketCountCheck.rows[0].confirmed_qty === ticketCountCheck.rows[0].issued_tickets,
    },
    duplicateAdmissionsPerTicket: dupAdmissions.rows[0].n,
    admissionsVsAdmittedAttempts: {
      admissions: admMismatch.rows[0].admissions,
      admittedAttempts: admMismatch.rows[0].admitted_attempts,
      consistent: admMismatch.rows[0].admissions === admMismatch.rows[0].admitted_attempts,
    },
  };

  const allPassed =
    invariants.oversoldSectors === 0 &&
    invariants.negativeInventorySectors === 0 &&
    invariants.holdsCountMismatch === 0 &&
    invariants.soldCountMismatch === 0 &&
    invariants.duplicatePaymentsPerReservation === 0 &&
    invariants.confirmedQtyVsIssuedTickets.consistent &&
    invariants.duplicateAdmissionsPerTicket === 0 &&
    invariants.admissionsVsAdmittedAttempts.consistent;

  return { allPassed, invariants };
}

(async () => {
  const schema = 'exp038_' + randomUUID().replaceAll('-', '').slice(0, 12);
  const management = new Pool({ connectionString: DATABASE_URL, max: 4 });
  const pool = new Pool({
    connectionString: DATABASE_URL,
    options: `-c search_path=${schema}`,
    max: 20,
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
    statement_timeout: 15_000,
  });
  const cache = new RedisCatalogCache(REDIS_URL, `aforo:catalog:v1:${schema}:events`, 30, 15);
  await cache.connect().catch(() => {});

  let server;
  const report = {
    generatedAt: new Date().toISOString(),
    environment: {
      nodeVersion: process.version,
      platform: `${os.platform()} ${os.arch()}`,
      cpus: os.cpus().length,
      totalMemGB: Number((os.totalmem() / 1024 ** 3).toFixed(2)),
      postgres: 'PostgreSQL 16 (Docker local 127.0.0.1:55432, pool max=20, statement_timeout=15000ms)',
      redis: 'Redis 7 (Docker local 127.0.0.1:56379)',
      isolatedSchema: schema,
      apiCoreMode: 'academic-demo (HTTP real sobre 127.0.0.1 efímero, backlog=4096)',
    },
    scenarios: {},
    sqlAudit: null,
  };

  try {
    await management.query(`CREATE SCHEMA ${schema}`);
    await pool.query(fs.readFileSync(path.join(BACKEND_ROOT, 'schema.sql'), 'utf8').replace(/^\uFEFF/, ''));
    await pool.query(fs.readFileSync(path.join(BACKEND_ROOT, 'migrations', '013-mercado-pago-test.sql'), 'utf8'));

    const core = createCore(pool, SECRET, OPERATOR_KEY, cache);
    server = httpServer(core, spec, { demoAuth: true });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', 4096, resolve));
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    const createEvent = async (eventId, capacity, unitCents = 8000) => {
      await pool.query('INSERT INTO catalog_events VALUES ($1,$2,$3)', [eventId, eventId, `Evento ${eventId}`]);
      await pool.query('INSERT INTO catalog_sectors VALUES ($1,$2,$3,$4)', [eventId, 'general', 'General', unitCents]);
      await pool.query('INSERT INTO sector_inventory(event_id,sector_id,capacity) VALUES ($1,$2,$3)', [eventId, 'general', capacity]);
    };

    const getToken = async (role = 'FAN') => {
      const res = await fetch(`${baseUrl}/api/v1/identity/demo-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(role === 'GATE_OPERATOR' ? { role, operatorKey: OPERATOR_KEY } : { role }),
      });
      assert.equal(res.status, 200);
      return (await res.json()).token;
    };

    const createTokens = async (count) => {
      const tokens = [];
      // Generar en lotes de 50 para preparar antes de la barrera
      for (let i = 0; i < count; i += 50) {
        const batch = Array.from({ length: Math.min(50, count - i) }, () => getToken('FAN'));
        tokens.push(...(await Promise.all(batch)));
      }
      return tokens;
    };

    const runHoldContention = async (id, buyersCount, capacity) => {
      const eventId = `ev-${id.toLowerCase()}`;
      await createEvent(eventId, capacity);
      const tokens = await createTokens(buyersCount);
      const barrier = createBarrier();

      const latencies = [];
      let successes = 0;
      let expectedRejections = 0;
      let technicalErrors = 0;
      const statusCounts = {};
      const errorCodes = {};
      const winningHolds = [];

      const tasks = tokens.map(async (token) => {
        await barrier.gate;
        const t0 = performance.now();
        try {
          const res = await fetch(`${baseUrl}/api/v1/reservations/hold`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
              'Idempotency-Key': randomUUID(),
            },
            body: JSON.stringify({ eventId, sectorId: 'general', quantity: 1 }),
          });
          const elapsed = performance.now() - t0;
          latencies.push(elapsed);
          statusCounts[res.status] = (statusCounts[res.status] || 0) + 1;
          const body = await res.json().catch(() => ({}));
          if (res.status === 200) {
            successes++;
            winningHolds.push({ token, hold: body });
          } else if (res.status === 409 && body?.error?.code === 'SECTOR_CAPACITY_EXCEEDED') {
            expectedRejections++;
            errorCodes[body.error.code] = (errorCodes[body.error.code] || 0) + 1;
          } else {
            technicalErrors++;
            const code = body?.error?.code || `HTTP_${res.status}`;
            errorCodes[code] = (errorCodes[code] || 0) + 1;
          }
        } catch (err) {
          latencies.push(performance.now() - t0);
          technicalErrors++;
          const code = err?.code || 'NETWORK_ERROR';
          errorCodes[code] = (errorCodes[code] || 0) + 1;
        }
      });

      const startAll = performance.now();
      barrier.release();
      await Promise.all(tasks);
      const totalMs = performance.now() - startAll;

      const { rows: [inv] } = await pool.query(
        'SELECT capacity, sold_count, active_holds_count FROM sector_inventory WHERE event_id=$1 AND sector_id=$2',
        [eventId, 'general'],
      );

      assert.ok(successes <= capacity, `${id}: SOBREVENTA DETECTADA (${successes} > ${capacity})`);
      assert.equal(inv.active_holds_count, successes, `${id}: active_holds_count (${inv.active_holds_count}) !== successes (${successes})`);
      assert.ok(inv.sold_count + inv.active_holds_count <= inv.capacity, `${id}: invariante de aforo violada en PostgreSQL`);

      return {
        scenario: id,
        buyers: buyersCount,
        capacity,
        requests: buyersCount,
        successes,
        expectedBusinessRejections: expectedRejections,
        technicalErrors,
        statusCounts,
        errorCodes,
        finalInventory: inv,
        ...summarizeLatencies(latencies, totalMs),
        winningHolds,
      };
    };

    // CP-01: 2 compradores -> 1 entrada
    const cp01 = await runHoldContention('CP-01', 2, 1);
    report.scenarios['CP-01'] = { ...cp01, winningHolds: undefined };

    // CP-02: 10 compradores -> 1 entrada
    const cp02 = await runHoldContention('CP-02', 10, 1);
    report.scenarios['CP-02'] = { ...cp02, winningHolds: undefined };

    // CP-03: 100 compradores -> 10 entradas
    const cp03 = await runHoldContention('CP-03', 100, 10);
    report.scenarios['CP-03'] = { ...cp03, winningHolds: undefined };

    // CP-04: 1000 compradores -> 100 entradas
    const cp04 = await runHoldContention('CP-04', 1000, 100);
    report.scenarios['CP-04'] = { ...cp04, winningHolds: undefined };

    // CP-05: 25 reintentos concurrentes de confirmación de pago DEMO con misma Idempotency-Key
    {
      const winner = cp01.winningHolds[0];
      const payKey = randomUUID();
      const retries = 25;
      const barrier = createBarrier();
      const latencies = [];
      let successes = 0;
      let technicalErrors = 0;
      const orderIds = new Set();
      const ticketIds = new Set();
      let confirmedTicketToken = null;

      const tasks = Array.from({ length: retries }, async () => {
        await barrier.gate;
        const t0 = performance.now();
        try {
          const res = await fetch(`${baseUrl}/api/v1/payments/demo`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${winner.token}`,
              'Idempotency-Key': payKey,
            },
            body: JSON.stringify({ reservationId: winner.hold.id, method: 'card' }),
          });
          latencies.push(performance.now() - t0);
          const body = await res.json().catch(() => ({}));
          if (res.status === 200 && body?.order?.id) {
            successes++;
            orderIds.add(body.order.id);
            for (const t of body.tickets || []) {
              ticketIds.add(t.id);
              confirmedTicketToken = t.token;
            }
          } else {
            technicalErrors++;
          }
        } catch {
          latencies.push(performance.now() - t0);
          technicalErrors++;
        }
      });

      const tStart = performance.now();
      barrier.release();
      await Promise.all(tasks);
      const totalMs = performance.now() - tStart;

      const { rows: [payCount] } = await pool.query('SELECT count(*)::int AS n FROM payments WHERE reservation_id=$1', [winner.hold.id]);
      const { rows: [outboxCount] } = await pool.query('SELECT count(*)::int AS n FROM outbox_events WHERE processed_at IS NOT NULL');

      assert.equal(successes, retries, 'CP-05: todos los reintentos idempotentes deben retornar 200 con la misma orden');
      assert.equal(technicalErrors, 0);
      assert.equal(orderIds.size, 1, 'CP-05: debe existir exactamente 1 orden única');
      assert.equal(ticketIds.size, 1, 'CP-05: debe emitirse exactamente 1 boleto');
      assert.equal(payCount.n, 1, 'CP-05: debe existir exactamente 1 fila en payments');

      report.scenarios['CP-05'] = {
        scenario: 'CP-05',
        concurrentRetries: retries,
        requests: retries,
        successes,
        expectedBusinessRejections: 0,
        technicalErrors,
        uniqueOrderIdsReturned: orderIds.size,
        uniqueTicketIdsReturned: ticketIds.size,
        dbPaymentsRows: payCount.n,
        dbProcessedOutboxRows: outboxCount.n,
        ...summarizeLatencies(latencies, totalMs),
      };

      // CP-07: 20 intentos simultáneos de admisión con el mismo QR firmado Ed25519
      const operatorToken = await getToken('GATE_OPERATOR');
      const scanAttempts = 20;
      const scanBarrier = createBarrier();
      const scanLatencies = [];
      let admittedTrue = 0;
      let admittedFalse = 0;
      let scanTechErrors = 0;

      const scanTasks = Array.from({ length: scanAttempts }, async () => {
        await scanBarrier.gate;
        const t0 = performance.now();
        try {
          const res = await fetch(`${baseUrl}/api/v1/access/validate-entry`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${operatorToken}`,
            },
            body: JSON.stringify({ token: confirmedTicketToken, attemptId: randomUUID() }),
          });
          scanLatencies.push(performance.now() - t0);
          const body = await res.json().catch(() => ({}));
          if (res.status === 200 && body.admitted === true) admittedTrue++;
          else if (res.status === 200 && body.admitted === false) admittedFalse++;
          else scanTechErrors++;
        } catch {
          scanLatencies.push(performance.now() - t0);
          scanTechErrors++;
        }
      });

      const scanStart = performance.now();
      scanBarrier.release();
      await Promise.all(scanTasks);
      const scanTotalMs = performance.now() - scanStart;

      assert.equal(admittedTrue, 1, `CP-07: debe admitirse exactamente 1 vez (fue ${admittedTrue})`);
      assert.equal(admittedFalse, scanAttempts - 1, 'CP-07: el resto debe ser rechazado como duplicado');
      assert.equal(scanTechErrors, 0);

      report.scenarios['CP-07'] = {
        scenario: 'CP-07',
        concurrentScans: scanAttempts,
        requests: scanAttempts,
        admittedTrue,
        expectedDuplicateRejections: admittedFalse,
        technicalErrors: scanTechErrors,
        ...summarizeLatencies(scanLatencies, scanTotalMs),
      };
    }

    // CP-06: Expiración de 15 reservas y recuperación concurrente del inventario
    {
      const eventId = 'ev-cp-06';
      const cap = 15;
      await createEvent(eventId, cap);
      const tokens = await createTokens(cap);
      const t0 = performance.now();
      // Crear 15 reservas activas
      await Promise.all(
        tokens.map((tok) =>
          fetch(`${baseUrl}/api/v1/reservations/hold`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}`, 'Idempotency-Key': randomUUID() },
            body: JSON.stringify({ eventId, sectorId: 'general', quantity: 1 }),
          }).then((r) => assert.equal(r.status, 200)),
        ),
      );
      const beforeExpire = (await pool.query('SELECT active_holds_count FROM sector_inventory WHERE event_id=$1', [eventId])).rows[0].active_holds_count;
      // Simular vencimiento determinista del TTL de 600s
      await pool.query("UPDATE reservations SET expires_at = statement_timestamp() - interval '1 second' WHERE event_id=$1 AND status='PENDING_PAYMENT'", [eventId]);
      // Disparar 5 workers de expiración concurrentemente
      const releasedCounts = await Promise.all(Array.from({ length: 5 }, () => core.reservations.expire()));
      const totalReleased = releasedCounts.reduce((a, b) => a + b, 0);
      const afterExpire = (await pool.query('SELECT active_holds_count FROM sector_inventory WHERE event_id=$1', [eventId])).rows[0].active_holds_count;
      // Re-reservar los 15 cupos recuperados con nuevos compradores
      const newTokens = await createTokens(cap);
      const rebooked = await Promise.all(
        newTokens.map((tok) =>
          fetch(`${baseUrl}/api/v1/reservations/hold`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}`, 'Idempotency-Key': randomUUID() },
            body: JSON.stringify({ eventId, sectorId: 'general', quantity: 1 }),
          }),
        ),
      );
      const rebookedOk = rebooked.filter((r) => r.status === 200).length;
      const totalMs = performance.now() - t0;

      assert.equal(beforeExpire, cap);
      assert.equal(totalReleased, cap, 'CP-06: deben liberarse exactamente 15 reservas sin doble decremento');
      assert.equal(afterExpire, 0);
      assert.equal(rebookedOk, cap, 'CP-06: los 15 cupos recuperados deben volver a ser reservables');

      report.scenarios['CP-06'] = {
        scenario: 'CP-06',
        initialHolds: beforeExpire,
        concurrentExpireWorkers: 5,
        totalReleased,
        inventoryAfterExpire: afterExpire,
        rebookedAfterRecovery: rebookedOk,
        technicalErrors: 0,
        durationMs: Math.round(totalMs),
      };
    }

    // CP-08: Carga sostenida y comportamiento bajo saturación (5s con 25 workers concurrentes: lecturas catálogo + reservas sobre 25 cupos)
    {
      const eventId = 'ev-cp-08';
      const cap = 25;
      await createEvent(eventId, cap);
      const workerCount = 25;
      const tokens = await createTokens(workerCount);
      const durationTargetMs = 5000;
      const deadline = performance.now() + durationTargetMs;
      const latencies = [];
      let catalogReadsOk = 0;
      let holdSuccesses = 0;
      let holdRejections = 0;
      let technicalErrors = 0;

      const tStart = performance.now();
      await Promise.all(
        tokens.map(async (tok, idx) => {
          let iter = 0;
          while (performance.now() < deadline) {
            const isHold = iter % 3 === 0;
            const reqStart = performance.now();
            try {
              if (isHold) {
                const res = await fetch(`${baseUrl}/api/v1/reservations/hold`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok}`, 'Idempotency-Key': randomUUID() },
                  body: JSON.stringify({ eventId, sectorId: 'general', quantity: 1 }),
                });
                latencies.push(performance.now() - reqStart);
                const body = await res.json().catch(() => ({}));
                if (res.status === 200) holdSuccesses++;
                else if (res.status === 409 && (body?.error?.code === 'SECTOR_CAPACITY_EXCEEDED' || body?.error?.code === 'QUOTA_EXCEEDED')) holdRejections++;
                else technicalErrors++;
              } else {
                const res = await fetch(`${baseUrl}/api/v1/catalog/events`);
                await res.arrayBuffer();
                latencies.push(performance.now() - reqStart);
                if (res.status === 200) catalogReadsOk++;
                else technicalErrors++;
              }
            } catch {
              latencies.push(performance.now() - reqStart);
              technicalErrors++;
            }
            iter++;
            if (iter > 200 && idx === -1) break;
          }
        }),
      );
      const totalMs = performance.now() - tStart;

      assert.ok(holdSuccesses <= cap, `CP-08: SOBREVENTA bajo saturación (${holdSuccesses} > ${cap})`);

      report.scenarios['CP-08'] = {
        scenario: 'CP-08',
        workers: workerCount,
        targetDurationMs: durationTargetMs,
        requests: latencies.length,
        catalogReadsOk,
        holdSuccesses,
        expectedBusinessRejections: holdRejections,
        technicalErrors,
        ...summarizeLatencies(latencies, totalMs),
      };
    }

    // Auditoría SQL definitiva de las 7 invariantes
    report.sqlAudit = await runSqlInvariants(pool);
    assert.equal(report.sqlAudit.allPassed, true, `Invariantes SQL fallaron: ${JSON.stringify(report.sqlAudit)}`);

    fs.writeFileSync(path.join(EVIDENCE_DIR, 'concurrency-038-report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve));
    try { await Promise.resolve(cache.close?.()); } catch {}
    await pool.end();
    await management.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => {});
    await management.end();
  }
})();
