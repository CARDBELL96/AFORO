const { parentPort, workerData } = require('node:worker_threads');
const http = require('node:http');
const { randomUUID } = require('node:crypto');
const { performance } = require('node:perf_hooks');

const { barrierBuf, ports, tasks, mode, durationMs } = workerData;
const barrier = new Int32Array(barrierBuf);

// Un Agent por puerto de réplica para maximizar paralelismo real sin cuellos de socket
const agents = new Map(
  ports.map((p) => [p, new http.Agent({ keepAlive: true, maxSockets: 2048, keepAliveMsecs: 30_000 })]),
);

function sendReq(port, method, apiPath, headers, bodyStr) {
  return new Promise((resolve, reject) => {
    const agent = agents.get(port);
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: apiPath,
        method,
        agent,
        timeout: 60_000,
        headers: {
          ...(bodyStr !== undefined ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(bodyStr) } : {}),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const buf = Buffer.concat(chunks);
          let body = null;
          if (method === 'POST') {
            try { body = JSON.parse(buf.toString('utf8')); } catch {}
          }
          resolve({ status: res.statusCode, body, bytes: buf.length });
        });
      },
    );
    req.on('timeout', () => req.destroy(Object.assign(new Error('REQUEST_TIMEOUT'), { code: 'REQUEST_TIMEOUT' })));
    req.on('error', reject);
    if (bodyStr !== undefined) req.write(bodyStr);
    req.end();
  });
}

(async () => {
  // Señalar que el worker está listo y esperar liberación simultánea de la barrera
  parentPort.postMessage({ type: 'armed' });
  Atomics.wait(barrier, 0, 0);

  const latencies = [];
  const statusCounts = {};
  const errorCodes = {};
  const kindCounts = {};
  let firstTx = null;
  let lastTx = null;

  const recordResult = (kind, status, code, elapsed) => {
    latencies.push(elapsed);
    statusCounts[status] = (statusCounts[status] || 0) + 1;
    if (code) errorCodes[code] = (errorCodes[code] || 0) + 1;
    kindCounts[kind] = (kindCounts[kind] || 0) + 1;
  };

  if (mode === 'sustained') {
    const deadline = performance.now() + durationMs;
    const concurrency = tasks.length;
    await Promise.all(
      tasks.map(async (t, idx) => {
        let iter = 0;
        while (performance.now() < deadline) {
          const port = ports[(idx + iter) % ports.length];
          const isHold = iter % 5 === 0;
          const t0 = performance.now();
          const nowWall = Date.now();
          if (firstTx === null) firstTx = nowWall;
          lastTx = nowWall;
          try {
            if (isHold) {
              const res = await sendReq(
                port,
                'POST',
                '/api/v1/reservations/hold',
                { Authorization: `Bearer ${t.token}`, 'Idempotency-Key': randomUUID() },
                t.bodyStr,
              );
              const code = res.status !== 200 ? (res.body?.error?.code || `HTTP_${res.status}`) : null;
              recordResult('hold', res.status, code, performance.now() - t0);
            } else {
              const res = await sendReq(port, 'GET', '/api/v1/catalog/events', { 'Accept-Encoding': 'gzip' });
              const code = res.status !== 200 ? `HTTP_${res.status}` : null;
              recordResult('catalog', res.status, code, performance.now() - t0);
            }
          } catch (err) {
            recordResult(isHold ? 'hold' : 'catalog', 0, err?.code || 'SOCKET_ERROR', performance.now() - t0);
          }
          iter++;
        }
      }),
    );
  } else {
    // Disparo simultáneo real de todos los tasks asignados a este worker
    await Promise.all(
      tasks.map(async (t, idx) => {
        const port = ports[idx % ports.length];
        const nowWall = Date.now();
        if (firstTx === null) firstTx = nowWall;
        lastTx = nowWall;
        const t0 = performance.now();
        try {
          const headers = { ...t.headers };
          if (t.addIdempotency) headers['Idempotency-Key'] = randomUUID();
          const res = await sendReq(port, t.method, t.path, headers, t.bodyStr);
          let code = null;
          if (res.status !== 200) {
            code = res.body?.error?.code || `HTTP_${res.status}`;
          } else if (t.kind === 'scan') {
            code = res.body?.admitted ? 'ADMITTED_TRUE' : 'ADMITTED_FALSE';
          }
          recordResult(t.kind || t.method, res.status, code, performance.now() - t0);
        } catch (err) {
          recordResult(t.kind || t.method, 0, err?.code || 'SOCKET_ERROR', performance.now() - t0);
        }
      }),
    );
  }

  for (const ag of agents.values()) ag.destroy();
  parentPort.postMessage({
    type: 'done',
    firstTx,
    lastTx,
    latencies,
    statusCounts,
    errorCodes,
    kindCounts,
  });
})();
