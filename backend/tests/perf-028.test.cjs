const { request } = require('node:http');
const { brotliDecompressSync, gunzipSync } = require('node:zlib');
const { httpServer } = require('../dist/http');
const { CachedProjection } = require('../dist/modules/catalog/application/cache-aside');

function httpGet(port, path, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = request({ hostname: '127.0.0.1', port, path, method: 'GET', headers }, res => {
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end();
  });
}

describe('Fase 028 · P0/P1 compresión, caché pública, ETag y paginación', () => {
  const sampleEvents = Array.from({ length: 30 }, (_, i) => ({
    id: `ev-${i}`,
    slug: `ev-${i}`,
    title: `Concierto ${i} en vivo`.padEnd(60, ' '),
    artist: `Artista ${i % 5}`,
    category: i % 2 === 0 ? 'indie' : 'rock',
    venue: { name: `Recinto ${i}`, city: i % 3 === 0 ? 'Lima' : 'Cusco' },
    sectors: [{ id: 'general', name: 'General', priceCents: 10000, capacity: 400, available: 350 }],
  }));

  let server;
  let port;
  let loadCalls = 0;

  beforeAll(async () => {
    const store = new Map();
    const cachePort = {
      async read() { return store.get('published') ?? null; },
      async putIfUnchanged(expected, value) {
        const cur = store.get('published') ?? null;
        if (cur === expected) store.set('published', value);
      },
    };
    const projection = new CachedProjection(async () => { loadCalls++; return sampleEvents; }, Array.isArray, cachePort);
    const fakeCore = {
      catalog: {
        events: async () => sampleEvents.map(e => ({ id: e.id, slug: e.slug, title: e.title, sectors: e.sectors })),
        metrics: () => ({ enabled: true, requests: 1, hits: 1, misses: 0, readFailures: 0, writeFailures: 0, sourceLoads: 0, coalesced: 0 }),
      },
      published: () => projection.read(),
      publishedMetrics: () => projection.metrics(),
      identity: { authorize: () => { throw new Error('no'); }, session: () => ({}) },
      reservations: {},
      approve: async () => ({}),
      wallet: async () => [],
      access: {},
    };
    server = httpServer(fakeCore, { openapi: '3.1.0', paths: {} }, { origins: new Set(['https://aforo-web.example']) });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    port = server.address().port;
  });

  afterAll(async () => {
    await new Promise(resolve => server.close(resolve));
  });

  test('negocia Brotli y gzip solo en catálogo público y conserva no-store sin compresión en /health', async () => {
    const brRes = await httpGet(port, '/api/v1/catalog/published', { 'Accept-Encoding': 'br, gzip' });
    expect(brRes.status).toBe(200);
    expect(brRes.headers['content-encoding']).toBe('br');
    expect(brRes.headers['cache-control']).toMatch(/^public, max-age=15/);
    expect(brRes.headers['vary']).toContain('Accept-Encoding');
    expect(brRes.headers['etag']).toMatch(/^W\/"[A-Za-z0-9_-]{16}"$/);
    expect(JSON.parse(brotliDecompressSync(brRes.body).toString('utf8')).length).toBe(30);

    const gzRes = await httpGet(port, '/api/v1/catalog/published', { 'Accept-Encoding': 'gzip' });
    expect(gzRes.status).toBe(200);
    expect(gzRes.headers['content-encoding']).toBe('gzip');
    expect(JSON.parse(gunzipSync(gzRes.body).toString('utf8')).length).toBe(30);

    const notMod = await httpGet(port, '/api/v1/catalog/published', {
      Origin: 'https://aforo-web.example',
      'Accept-Encoding': 'gzip',
      'If-None-Match': `W/"otro-etag", ${brRes.headers['etag']}`,
    });
    expect(notMod.status).toBe(304);
    expect(notMod.body.length).toBe(0);
    expect(notMod.headers['access-control-expose-headers']).toContain('ETag');

    const starMod = await httpGet(port, '/api/v1/catalog/published', { 'If-None-Match': '*' });
    expect(starMod.status).toBe(304);

    const health = await httpGet(port, '/health', { 'Accept-Encoding': 'br, gzip' });
    expect(health.status).toBe(200);
    expect(health.headers['content-encoding']).toBeUndefined();
    expect(health.headers['cache-control']).toBe('no-store');
    expect(loadCalls).toBe(1);
  });

  test('soporta paginación y filtros compatibles en /api/v1/catalog/published con X-Total-Count y límites seguros', async () => {
    const page1 = await httpGet(port, '/api/v1/catalog/published?city=Lima&genre=indie&limit=3&offset=0');
    expect(page1.status).toBe(200);
    expect(page1.headers['x-total-count']).toBe('5');
    expect(page1.headers['x-limit']).toBe('3');
    expect(page1.headers['x-offset']).toBe('0');
    const items = JSON.parse(page1.body.toString('utf8'));
    expect(items.length).toBe(3);
    expect(items.every(e => e.venue.city === 'Lima' && e.category === 'indie')).toBe(true);

    const bad = await httpGet(port, '/api/v1/catalog/published?limit=999');
    expect(bad.status).toBe(400);

    const hugeQ = await httpGet(port, '/api/v1/catalog/published?q=' + 'x'.repeat(121));
    expect(hugeQ.status).toBe(400);
  });

  test('SEC-028-01 y SEC-028-02: RedisCatalogCache registra :published por defecto y createCore valida TTL 1–60 s', () => {
    const { RedisCatalogCache } = require('../dist/modules/catalog/infrastructure/redis');
    const { createCore } = require('../dist/core');
    const c = new RedisCatalogCache('redis://127.0.0.1:1', 'aforo:catalog:v1:db:events', 30);
    expect([...c.extraKeys]).toContain('aforo:catalog:v1:db:published');
    c.close();

    const prev = process.env.REDIS_PUBLISHED_TTL_SECONDS;
    const validSecret = 'a'.repeat(32);
    try {
      process.env.REDIS_PUBLISHED_TTL_SECONDS = 'abc';
      expect(() => createCore({}, validSecret)).toThrow(/TTL/);
      process.env.REDIS_PUBLISHED_TTL_SECONDS = '999';
      expect(() => createCore({}, validSecret)).toThrow(/TTL/);
    } finally {
      if (prev === undefined) delete process.env.REDIS_PUBLISHED_TTL_SECONDS;
      else process.env.REDIS_PUBLISHED_TTL_SECONDS = prev;
    }
  });

  test('CachedProjection coalesce lecturas simultáneas y recarga tras invalidación', async () => {
    let raw = null;
    let loads = 0;
    const portMock = {
      async read() { return raw; },
      async putIfUnchanged(expected, value) { if (raw === expected) raw = value; },
    };
    const proj = new CachedProjection(async () => {
      loads++;
      await new Promise(r => setTimeout(r, 25));
      return [{ id: 'a' }];
    }, Array.isArray, portMock);

    const [a, b, c] = await Promise.all([proj.read(), proj.read(), proj.read()]);
    expect(loads).toBe(1);
    expect(a.length + b.length + c.length).toBe(3);
    expect(proj.metrics().coalesced).toBe(2);

    const hit = await proj.read();
    expect(hit.length).toBe(1);
    expect(proj.metrics().hits).toBe(1);

    raw = 'invalidated:test-uuid';
    await proj.read();
    expect(loads).toBe(2);
  });
});
