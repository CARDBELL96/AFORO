const { once } = require('node:events');

const { parseDiscoverRequest, scrubSensitiveText } = require('../dist/modules/catalog/application/discover-contracts');
const { DiscoverQuota } = require('../dist/modules/catalog/application/discover-quota');
const { discoverEvents } = require('../dist/modules/catalog/application/discover');
const { closeDiscoverQuota } = require('../dist/modules/catalog/infrastructure/discover-http');
const { RedisDistributedQuota } = require('../dist/modules/catalog/infrastructure/redis');
const { httpServer } = require('../dist/http');
const { spec } = require('../dist/openapi');

const SAMPLE_CATALOG = [
  {
    id: 'ev-ayacucho-1',
    slug: 'uchpa-ayacucho',
    title: 'Uchpa · Peña de música andina en Ayacucho',
    startsOn: '2026-12-19', // sábado
    time: '20:00',
    artist: 'Uchpa',
    description: 'Blues andino en vivo en el corazón de Huamanga.',
    category: 'folclore',
    demo: true,
    territory: { department: 'Ayacucho', province: 'Huamanga', district: 'Ayacucho' },
    venue: { name: 'Teatro Municipal de Huamanga', city: 'Ayacucho' },
    sectors: [
      { id: 'general', name: 'General', priceCents: 6500, capacity: 120, available: 45 },
      { id: 'vip', name: 'VIP', priceCents: 11000, capacity: 60, available: 12 },
    ],
  },
  {
    id: 'ev-lima-rock',
    slug: 'los-vaguens',
    title: 'Los Vaguens',
    startsOn: '2026-12-20', // domingo
    time: '21:00',
    artist: 'Los Vaguens',
    description: 'Indie rock y guitarras crudas en Barranco.',
    category: 'rock-indie',
    demo: true,
    territory: { department: 'Lima', province: 'Lima', district: 'Barranco' },
    venue: { name: 'Sargento Pimienta', city: 'Lima' },
    sectors: [
      { id: 'general', name: 'General', priceCents: 7000, capacity: 200, available: 80 },
      { id: 'vip', name: 'Preferente', priceCents: 12000, capacity: 80, available: 15 },
    ],
  },
  {
    id: 'ev-cusco-caro',
    slug: 'festival-cusco-vip',
    title: 'Gran Festival Electrónico de Cusco',
    startsOn: '2026-12-22',
    time: '22:00',
    artist: 'DJ Andino',
    description: 'Sesión electrónica de altura.',
    category: 'electronica',
    demo: true,
    territory: { department: 'Cusco', province: 'Cusco', district: 'Cusco' },
    venue: { name: 'Explanada Sacsayhuamán', city: 'Cusco' },
    sectors: [
      { id: 'general', name: 'General', priceCents: 24000, capacity: 400, available: 110 },
    ],
  },
  {
    id: 'ev-ayacucho-gratis',
    slug: 'feria-cultural-huamanga',
    title: 'Feria Cultural Abierta de Huamanga',
    startsOn: '2026-12-19',
    time: '16:00',
    artist: 'Colectivo Cultural Ayacucho',
    description: 'Música y cultura libre para toda la familia.',
    category: 'cultura',
    demo: true,
    territory: { department: 'Ayacucho', province: 'Huamanga', district: 'Ayacucho' },
    venue: { name: 'Plaza Mayor de Huamanga', city: 'Ayacucho' },
    sectors: [
      { id: 'libre', name: 'Ingreso Libre', priceCents: 0, capacity: 300, available: 210 },
    ],
  },
];

describe('AFORO Discover — Contratos, motor determinista y cuotas', () => {
  it('valida entradas y elimina PII antes de enviar contexto al proveedor', () => {
    expect(parseDiscoverRequest({ version: 1, query: '<script>alert(1)</script>' })).toBeUndefined();
    expect(parseDiscoverRequest({ version: 1, query: 'a'.repeat(401) })).toBeUndefined();

    const parsed = parseDiscoverRequest({
      version: 1,
      query: 'Busco conciertos en Ayacucho, mi correo es ana@test.pe y cel 987654321',
      preferences: { city: 'Ayacucho', genres: ['folclore'], useSavedPreferences: true },
    });
    expect(parsed).toBeDefined();
    expect(parsed.query).not.toContain('ana@test.pe');
    expect(parsed.query).not.toContain('987654321');
    expect(scrubSensitiveText('Bearer secreto_super_largo_123456')).toContain('[dato omitido]');
  });

  it('interpreta intención con proveedor generativo y fundamenta resultados 100% en catálogo real sin inventar eventos', async () => {
    const fakeProvider = {
      mode: 'generative',
      async generate() {
        return {
          mode: 'recommend',
          queryTerms: ['concierto', 'pareja', 'evento-inventado-que-no-existe'],
          genres: ['folclore'],
          cities: ['Ayacucho'],
          planType: 'couple',
          partySize: 2,
          maxTotalBudgetPen: 150,
          freeOnly: 'no',
          weekendOnly: 'no',
          dateWindow: 'any',
          compareCandidates: [],
          localSceneFocus: 'yes',
          replyLead: 'Entendí que buscas un concierto en pareja en Ayacucho con presupuesto total de S/ 150.',
          followUps: ['Ver más en Escena Local de Ayacucho'],
        };
      },
    };
    const req = parseDiscoverRequest({
      version: 1,
      query: 'Quiero ir a un concierto con mi enamorada en Ayacucho con S/ 150 entre los dos',
    });
    const { response } = await discoverEvents(req, SAMPLE_CATALOG, new Map(), fakeProvider, new AbortController().signal, new Date('2026-12-14T15:00:00-05:00'));
    expect(response.mode).toBe('generative');
    expect(response.intent.partySize).toBe(2);
    expect(response.intent.maxTotalBudgetPen).toBe(150);
    expect(response.recommendations.length).toBeGreaterThan(0);
    // Todos los resultados existen en SAMPLE_CATALOG y respetan el presupuesto de S/ 150 entre dos (<= S/ 75 c/u)
    const validIds = new Set(SAMPLE_CATALOG.map((e) => e.id));
    for (const rec of response.recommendations) {
      expect(validIds.has(rec.id)).toBe(true);
      expect(rec.city).toBe('Ayacucho');
      expect(rec.estimatedTotalPen).toBeLessThanOrEqual(150);
    }
    expect(response.localSceneLink?.href).toContain('/escena-local');
  });

  it('soporta eventos gratuitos, comparación estructurada y fallback honesto cuando Gemini falla', async () => {
    const failingProvider = {
      mode: 'generative',
      async generate() {
        throw new Error('upstream 503');
      },
    };
    const freeReq = parseDiscoverRequest({ version: 1, query: 'Quiero eventos gratuitos' });
    const freeRes = await discoverEvents(freeReq, SAMPLE_CATALOG, new Map(), failingProvider, new AbortController().signal);
    expect(freeRes.response.mode).toBe('fallback');
    expect(freeRes.response.providerNotice).toBeTruthy();
    expect(freeRes.response.recommendations[0].slug).toBe('feria-cultural-huamanga');
    expect(freeRes.response.recommendations[0].isFree).toBe(true);

    // Cuando no hay eventos de S/ 0, lo declara honestamente sin inventar
    const paidOnly = SAMPLE_CATALOG.filter((e) => e.slug !== 'feria-cultural-huamanga');
    const honestRes = await discoverEvents(freeReq, paidOnly, new Map(), undefined, new AbortController().signal);
    expect(honestRes.response.reply).toContain('no hay eventos de ingreso gratuito');
    expect(honestRes.response.recommendations[0].minPricePen).toBe(65);

    // Comparación estructurada
    const cmpReq = parseDiscoverRequest({ version: 1, query: 'Compara Los Vaguens vs Uchpa' });
    const cmpRes = await discoverEvents(cmpReq, SAMPLE_CATALOG, new Map(), undefined, new AbortController().signal);
    expect(cmpRes.response.intent.mode).toBe('compare');
    expect(cmpRes.response.comparison?.length).toBeGreaterThanOrEqual(2);
  });

  it('aplica rate limit por IP, presupuesto diario y deduplicación en caché anónima', async () => {
    let now = 1_000_000;
    const quota = new DiscoverQuota({ perMinutePerIp: 2, dailyCallBudget: 3, dailyTokenBudget: 1000, clock: () => now });
    let calls = 0;
    const r1 = await quota.run('ip-a', 'anon-key-1', 200, async () => ({ ok: ++calls }));
    const r2 = await quota.run('ip-a', 'anon-key-1', 200, async () => ({ ok: ++calls }));
    expect(r1.cached).toBe(false);
    expect(r2.cached).toBe(true);
    expect(calls).toBe(1);

    await quota.run('ip-a', undefined, 200, async () => ({ ok: ++calls }));
    await expect(quota.run('ip-a', undefined, 200, async () => ({ ok: ++calls }))).rejects.toMatchObject({
      status: 429,
      code: 'discover_rate_limit',
    });

    // Presupuesto diario global
    now += 61_000;
    await quota.run('ip-b', undefined, 400, async () => ({ ok: ++calls }));
    await expect(quota.run('ip-b', undefined, 400, async () => ({ ok: ++calls }))).rejects.toMatchObject({
      status: 429,
      code: 'discover_budget_exhausted',
    });
  });

  it('expone HTTP status y query con Cache-Control private, no-store', async () => {
    const server = httpServer(
      {
        catalog: { events: async () => [], metrics: () => ({ enabled: false }) },
        identity: { authorize: () => '', session: () => ({ token: '' }) },
        accounts: undefined,
        reservations: {},
        approve: async () => ({}),
        wallet: async () => [],
        access: {},
        published: async () => SAMPLE_CATALOG,
      },
      spec,
    );
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const port = server.address().port;
    try {
      const statusRes = await fetch(`http://127.0.0.1:${port}/api/v1/catalog/discover/status`);
      expect(statusRes.status).toBe(200);
      const statusJson = await statusRes.json();
      expect(statusJson.version).toBe(1);
      expect(['generative', 'fallback']).toContain(statusJson.mode);

      const queryRes = await fetch(`http://127.0.0.1:${port}/api/v1/catalog/discover/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version: 1, query: 'Conciertos en Ayacucho para dos personas' }),
      });
      expect(queryRes.status).toBe(200);
      expect(queryRes.headers.get('cache-control')).toBe('private, no-store');
      const data = await queryRes.json();
      expect(data.recommendations.length).toBeGreaterThan(0);
      expect(data.recommendations[0].city).toBe('Ayacucho');
    } finally {
      server.close();
      closeDiscoverQuota();
    }
  });

  if (process.env.REDIS_URL) {
    it('aplica cuotas distribuidas compartidas en Redis entre dos instancias independientes', async () => {
      const ns = 'aforo:test:discover:' + Date.now();
      const r1 = new RedisDistributedQuota(process.env.REDIS_URL);
      const r2 = new RedisDistributedQuota(process.env.REDIS_URL);
      try {
        const q1 = new DiscoverQuota({ perMinutePerIp: 2, dailyCallBudget: 10, distributed: r1, namespace: ns });
        const q2 = new DiscoverQuota({ perMinutePerIp: 2, dailyCallBudget: 10, distributed: r2, namespace: ns });
        await q1.run('ip-dist', undefined, 100, async () => 'ok-1');
        await q2.run('ip-dist', undefined, 100, async () => 'ok-2');
        await expect(q1.run('ip-dist', undefined, 100, async () => 'ok-3')).rejects.toMatchObject({
          status: 429,
          code: 'discover_rate_limit',
        });
      } finally {
        r1.close();
        r2.close();
      }
    });
  }
});
