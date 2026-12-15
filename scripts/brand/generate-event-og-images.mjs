import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const {
  buildEventSocialMeta,
  loadEditorialOverlays,
} = require(resolve(process.cwd(), 'backend/dist/modules/catalog/application/social-meta.js'));
const {
  renderEventOgImage,
} = require(resolve(process.cwd(), 'backend/dist/modules/catalog/infrastructure/og-image.js'));

const apiOrigin = process.argv[2] || 'https://aforo-api-core.orangecliff-3520dd26.westus.azurecontainerapps.io';
const outDir = resolve(process.argv[3] || 'test-results/og-events-035');
const ogImgDir = resolve(outDir, 'og/eventos');
mkdirSync(ogImgDir, { recursive: true });

const overlays = loadEditorialOverlays(resolve(process.cwd(), 'backend/dist'));

async function readRemoteStudioMedia(mediaId) {
  const res = await fetch(`${apiOrigin}/api/v1/catalog/media?id=${encodeURIComponent(mediaId)}`, {
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const content = Buffer.from(await res.arrayBuffer());
  return { type: res.headers.get('content-type') || 'image/png', content };
}

async function main() {
  const res = await fetch(`${apiOrigin}/api/v1/catalog/published`, {
    redirect: 'error',
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error('No se pudo leer /api/v1/catalog/published: HTTP ' + res.status);
  const events = await res.json();
  const manifest = {};
  let totalBytes = 0;

  // Procesar en lotes de 8 para velocidad y bajo uso de memoria
  const batchSize = 8;
  for (let i = 0; i < events.length; i += batchSize) {
    const slice = events.slice(i, i + batchSize);
    await Promise.all(
      slice.map(async (ev) => {
        const meta = buildEventSocialMeta(ev, overlays);
        const jpeg = await renderEventOgImage(meta, readRemoteStudioMedia);
        const slugs = Array.from(new Set([meta.slug, ev.slug].filter(Boolean)));
        for (const s of slugs) {
          writeFileSync(resolve(ogImgDir, `${s}.jpg`), jpeg);
          manifest[s] = {
            canonicalSlug: meta.slug,
            version: meta.version,
            bytes: jpeg.length,
          };
        }
        totalBytes += jpeg.length;
      }),
    );
  }

  writeFileSync(resolve(outDir, 'og-manifest.json'), JSON.stringify(manifest));
  console.log(
    JSON.stringify({
      eventsProcessed: events.length,
      slugsMapped: Object.keys(manifest).length,
      totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
      outDir,
    }),
  );
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
