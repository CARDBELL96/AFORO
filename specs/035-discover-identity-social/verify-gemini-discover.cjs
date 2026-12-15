const { writeFileSync, mkdirSync } = require('node:fs');
const { resolve } = require('node:path');
const { execFileSync } = require('node:child_process');

const { geminiProvider } = require('../../backend/dist/modules/catalog/infrastructure/intelligence');
const { parseDiscoverRequest } = require('../../backend/dist/modules/catalog/application/discover-contracts');
const { discoverEvents } = require('../../backend/dist/modules/catalog/application/discover');
const { loadEditorialOverlays } = require('../../backend/dist/modules/catalog/application/social-meta');

function readDpapiKey() {
  const out = execFileSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-Command',
      ". 'scripts/cloud/AforoSecretStore.ps1'; Get-AforoCloudSecret -Key 'GEMINI_API_KEY'",
    ],
    { encoding: 'utf8' },
  ).trim();
  if (!out) throw new Error('GEMINI_API_KEY no encontrada en el almacén DPAPI local.');
  return out;
}

async function main() {
  const key = process.env.GEMINI_API_KEY || readDpapiKey();
  const model = process.env.AI_MODEL || 'gemini-3.1-flash-lite';
  const provider = geminiProvider(model, key);

  const catalogRes = await fetch('https://aforo.tech/api/v1/catalog/published');
  if (!catalogRes.ok) throw new Error('No se pudo obtener el catálogo publicado real: HTTP ' + catalogRes.status);
  const published = await catalogRes.json();
  const overlays = loadEditorialOverlays(resolve(__dirname, '../../backend/dist'));
  const validIds = new Set(published.map((e) => e.id));

  const cases = [
    {
      name: 'pareja-ayacucho-presupuesto',
      query: 'Quiero ir a un concierto con mi enamorada, en Ayacucho, con un presupuesto de S/ 150 entre los dos.',
    },
    {
      name: 'eventos-gratuitos-honesto',
      query: 'Busco eventos gratuitos en Perú',
    },
    {
      name: 'fin-de-semana-comparacion',
      query: 'Compara dos conciertos de rock o indie disponibles este fin de semana',
    },
    {
      name: 'escena-local-cusco',
      query: 'Recomiéndame conciertos de folclore o música andina en Cusco en Escena Local',
    },
  ];

  const results = [];
  for (const c of cases) {
    const req = parseDiscoverRequest({ version: 1, query: c.query });
    const started = performance.now();
    const out = await discoverEvents(req, published, overlays, provider, new AbortController().signal);
    const durationMs = Math.round(performance.now() - started);
    const allReal = out.response.recommendations.every((r) => validIds.has(r.id));
    if (!allReal) throw new Error(`Evento inventado detectado en caso ${c.name}`);
    results.push({
      name: c.name,
      mode: out.response.mode,
      durationMs,
      estimatedTokens: out.estimatedTokens,
      intent: out.response.intent,
      reply: out.response.reply,
      count: out.response.recommendations.length,
      allRealFromCatalog: allReal,
      topSlugs: out.response.recommendations.slice(0, 3).map((r) => ({
        slug: r.slug,
        title: r.title,
        city: r.city,
        minPricePen: r.minPricePen,
        estimatedTotalPen: r.estimatedTotalPen,
      })),
      hasComparison: Boolean(out.response.comparison?.length),
    });
  }

  // Cancelación real en vuelo
  const abortController = new AbortController();
  setTimeout(() => abortController.abort(), 35);
  let cancelCode = 'none';
  try {
    await discoverEvents(
      parseDiscoverRequest({ version: 1, query: 'Conciertos en Lima este mes' }),
      published,
      overlays,
      provider,
      abortController.signal,
    );
  } catch (err) {
    cancelCode = err?.code || 'aborted';
  }

  const report = {
    timestamp: new Date().toISOString(),
    model,
    totalPublishedEvents: published.length,
    cases: results,
    cancellationCode: cancelCode,
    allGenerative: results.every((r) => r.mode === 'generative'),
    zeroInventedEvents: results.every((r) => r.allRealFromCatalog),
  };

  const outDir = resolve(__dirname, 'evidencias');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(resolve(outDir, 'gemini-discover-real.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (!report.allGenerative || !report.zeroInventedEvents) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
