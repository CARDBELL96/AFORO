const { performance, monitorEventLoopDelay } = require('node:perf_hooks');
const path = require('node:path');

const BACKEND_DIST = process.env.BACKEND_DIST || '/app/dist';
const { Pool } = require('pg');
const { createCore } = require(path.join(BACKEND_DIST, 'core'));
const { httpServer } = require(path.join(BACKEND_DIST, 'http'));
const { spec } = require(path.join(BACKEND_DIST, 'openapi'));
const { RedisCatalogCache } = require(path.join(BACKEND_DIST, 'modules', 'catalog', 'infrastructure', 'redis'));

const PORT = Number(process.env.REPLICA_PORT);
const SCHEMA = process.env.PG_SCHEMA;
const DATABASE_URL = process.env.DATABASE_URL;
const REDIS_URL = process.env.REDIS_URL;
const SECRET = process.env.AFORO_SECRET;
const OPERATOR_KEY = process.env.AFORO_OPERATOR_KEY;
const POOL_MAX = Number(process.env.PG_POOL_MAX || 20);

const pool = new Pool({
  connectionString: DATABASE_URL,
  options: `-c search_path=${SCHEMA}`,
  max: POOL_MAX,
  connectionTimeoutMillis: 60_000,
  idleTimeoutMillis: 30_000,
  statement_timeout: 30_000,
});

const cache = new RedisCatalogCache(REDIS_URL, `aforo:catalog:v1:${SCHEMA}:events`, 30, 15);
const el = monitorEventLoopDelay({ resolution: 10 });
el.enable();

let rxCount = 0;
let firstRx = null;
let lastRx = null;
let maxPoolWaiting = 0;

const sampler = setInterval(() => {
  if (pool.waitingCount > maxPoolWaiting) maxPoolWaiting = pool.waitingCount;
}, 15);

(async () => {
  await cache.connect().catch(() => {});
  const core = createCore(pool, SECRET, OPERATOR_KEY, cache);
  const server = httpServer(core, spec, { demoAuth: true });
  server.keepAliveTimeout = 65_000;
  server.headersTimeout = 70_000;
  server.maxRequestsPerSocket = 0;

  server.on('request', (req) => {
    if (req.url && req.url.startsWith('/api/v1/')) {
      rxCount++;
      const now = Date.now();
      if (firstRx === null) firstRx = now;
      lastRx = now;
    }
  });

  process.on('message', async (msg) => {
    if (msg?.type === 'reset') {
      rxCount = 0;
      firstRx = null;
      lastRx = null;
      maxPoolWaiting = 0;
      el.reset();
      process.send?.({ type: 'reset_ok' });
    } else if (msg?.type === 'stats') {
      process.send?.({
        type: 'stats',
        port: PORT,
        rxCount,
        firstRx,
        lastRx,
        maxPoolWaiting,
        eventLoopP99Ms: Number((el.percentile(99) / 1e6).toFixed(2)),
        rssMB: Number((process.memoryUsage().rss / 1024 / 1024).toFixed(1)),
      });
    } else if (msg?.type === 'shutdown') {
      clearInterval(sampler);
      el.disable();
      server.close(async () => {
        try { await Promise.resolve(cache.close?.()); } catch {}
        await pool.end();
        process.exit(0);
      });
    }
  });

  server.listen(PORT, '127.0.0.1', 8192, () => {
    process.send?.({ type: 'ready', port: PORT });
  });
})();
