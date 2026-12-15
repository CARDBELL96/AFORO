const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { generate, geminiProvider } = require('../../backend/dist/modules/catalog/infrastructure/intelligence');
const { eventFieldNames } = require('../../backend/dist/modules/catalog/application/intelligence-contracts');

const model = process.env.AI_MODEL || 'gemini-2.5-flash';
const key = process.env.GEMINI_API_KEY;
if (!key) throw new Error('Falta GEMINI_API_KEY en el entorno del proceso.');

const outDir = path.join(__dirname, 'evidencias');
fs.mkdirSync(outDir, { recursive: true });

const brief = {
  concept: 'Qallariy: Awqaq Festival. Festival nocturno de música electrónica en Ayacucho, Perú, que fusiona sonidos andinos con melodic techno y electrónica experimental. Aforo referencial de 3000 asistentes. General: 1800, Preferencial: 800, VIP: 400. Paleta de referencia #0B061A, #4B1FA2, #F0C656.',
  category: 'Electrónica andina',
  location: 'Ayacucho, Perú',
  capacity: 3000,
};

async function timed(fn) {
  const start = performance.now();
  const value = await fn();
  return { ms: Math.round(performance.now() - start), value };
}

(async () => {
  const provider = geminiProvider(model, key);
  const report = {
    timestamp: new Date().toISOString(),
    model,
    capabilities: {},
    errors: {},
  };

  // 1. events/proposal (Creación asistida + identidad comercial)
  console.log('[1/8] events/proposal...');
  const propRes = await timed(() => generate('/api/ai/events/proposal', { version: 1, data: brief }, provider, new AbortController().signal, 25_000));
  assert.equal(propRes.value.version, 1);
  assert.equal(propRes.value.mode, 'generative');
  const propKeys = Object.keys(propRes.value.data);
  assert.equal(propKeys.length, eventFieldNames.length);
  console.log('[1/8] OK', propRes.ms + 'ms');
  report.capabilities.eventsProposal = {
    ok: true,
    durationMs: propRes.ms,
    mode: propRes.value.mode,
    fieldCount: propKeys.length,
    sample: {
      name: propRes.value.data.name,
      slogan: propRes.value.data.slogan,
      palette: [propRes.value.data.primaryColor, propRes.value.data.secondaryColor, propRes.value.data.accentColor],
      typography: propRes.value.data.typography,
      composition: propRes.value.data.composition,
    },
  };

  // 2. events/refine (Regeneración por campo individual)
  console.log('[2/8] events/refine...');
  const refineRes = await timed(() => generate('/api/ai/events/refine', {
    version: 1,
    data: { brief, field: 'slogan', current: propRes.value.data.slogan },
  }, provider, new AbortController().signal, 25_000));
  assert.equal(refineRes.value.mode, 'generative');
  assert.deepEqual(Object.keys(refineRes.value.data), ['slogan']);
  console.log('[2/8] OK', refineRes.ms + 'ms');
  report.capabilities.eventsRefine = {
    ok: true,
    durationMs: refineRes.ms,
    mode: refineRes.value.mode,
    field: 'slogan',
    sample: refineRes.value.data.slogan,
  };

  // 3. venues/suggest (Propuesta de distribución de recinto)
  console.log('[3/8] venues/suggest...');
  const venueRes = await timed(() => generate('/api/ai/venues/suggest', {
    version: 1,
    data: {
      template: 'Festival',
      capacity: 3000,
      dimensions: '80m x 50m',
      category: 'Electrónica andina',
      sectors: 'General, Preferencial, VIP',
      preferences: 'Distribución solicitada: General 1800, Preferencial 800, VIP 400',
    },
  }, provider, new AbortController().signal, 25_000));
  const totalCap = venueRes.value.data.sectors.reduce((s, x) => s + x.capacity, 0);
  assert.equal(totalCap, 3000);
  console.log('[3/8] OK', venueRes.ms + 'ms');
  report.capabilities.venuesSuggest = {
    ok: true,
    durationMs: venueRes.ms,
    mode: venueRes.value.mode,
    template: venueRes.value.data.template,
    totalCapacity: totalCap,
    sectors: venueRes.value.data.sectors.map(({ name, capacity, price, color }) => ({ name, capacity, price, color })),
  };

  // 4. sales/insights (Análisis inteligente de ventas con agregados DEMO sin PII)
  console.log('[4/8] sales/insights...');
  const salesRes = await timed(() => generate('/api/ai/sales/insights', {
    version: 1,
    data: {
      demo: 'DEMO',
      revenueCents: 18450000,
      paid: 920,
      reserved: 45,
      issued: 920,
      capacity: 3000,
      occupancy: 30.67,
      sectors: [
        { label: 'Sector 1', cents: 9000000, paid: 600, reserved: 25, capacity: 1800 },
        { label: 'Sector 2', cents: 5600000, paid: 220, reserved: 15, capacity: 800 },
        { label: 'Sector 3', cents: 3850000, paid: 100, reserved: 5, capacity: 400 },
      ],
      timeline: [
        { label: '2026-11', cents: 6200000 },
        { label: '2026-12', cents: 12250000 },
      ],
      methods: [
        { method: 'Tarjeta', cents: 11200000 },
        { method: 'Billetera digital', cents: 5450000 },
        { method: 'Transferencia', cents: 1800000 },
      ],
    },
  }, provider, new AbortController().signal, 25_000));
  assert.ok(salesRes.value.data.summary.length > 0);
  assert.ok(salesRes.value.data.limitations.length >= 1);
  console.log('[4/8] OK', salesRes.ms + 'ms');
  report.capabilities.salesInsights = {
    ok: true,
    durationMs: salesRes.ms,
    mode: salesRes.value.mode,
    observationsCount: salesRes.value.data.observations.length,
    recommendationsCount: salesRes.value.data.recommendations.length,
    limitationsCount: salesRes.value.data.limitations.length,
    summaryPreview: salesRes.value.data.summary.slice(0, 180),
  };

  // 5. Errores reales contra Gemini API
  // 5a. Credencial inválida real
  try {
    await generate('/api/ai/events/refine', { version: 1, data: { brief, field: 'slogan', current: '' } },
      geminiProvider(model, 'INVALID_GEMINI_TEST_KEY_034'), new AbortController().signal, 15_000);
    throw new Error('Debió fallar con provider_auth');
  } catch (err) {
    report.errors.invalidKey = { code: err.code, status: err.status };
    assert.ok(['provider_auth', 'provider_model'].includes(err.code), 'Código inesperado: ' + err.code);
  }

  // 5b. Modelo inexistente real
  try {
    await generate('/api/ai/events/refine', { version: 1, data: { brief, field: 'slogan', current: '' } },
      geminiProvider('gemini-nonexistent-model-034', key), new AbortController().signal, 15_000);
    throw new Error('Debió fallar con provider_model');
  } catch (err) {
    report.errors.invalidModel = { code: err.code, status: err.status };
    assert.equal(err.code, 'provider_model');
    assert.equal(err.status, 502);
  }

  // 5c. Cancelación real en vuelo
  const abortCtrl = new AbortController();
  const cancelPromise = generate('/api/ai/events/refine', { version: 1, data: { brief, field: 'slogan', current: '' } },
    provider, abortCtrl.signal, 25_000);
  setTimeout(() => abortCtrl.abort(), 15);
  try {
    await cancelPromise;
    throw new Error('Debió cancelarse');
  } catch (err) {
    report.errors.cancelled = { code: err.code, status: err.status };
    assert.equal(err.code, 'cancelled');
    assert.equal(err.status, 499);
  }

  // 5d. Timeout real corto
  try {
    await generate('/api/ai/events/refine', { version: 1, data: { brief, field: 'slogan', current: '' } },
      provider, new AbortController().signal, 20);
    throw new Error('Debió expirar por timeout');
  } catch (err) {
    report.errors.timeout = { code: err.code, status: err.status };
    assert.equal(err.code, 'timeout');
    assert.equal(err.status, 504);
  }

  fs.writeFileSync(path.join(outDir, 'gemini-real.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    model: report.model,
    eventsProposalMs: report.capabilities.eventsProposal.durationMs,
    eventsRefineMs: report.capabilities.eventsRefine.durationMs,
    venuesSuggestMs: report.capabilities.venuesSuggest.durationMs,
    salesInsightsMs: report.capabilities.salesInsights.durationMs,
    errors: report.errors,
  }, null, 2));
})().catch((err) => {
  console.error('FAILED:', err.code || err.name, err.message);
  process.exitCode = 1;
});
