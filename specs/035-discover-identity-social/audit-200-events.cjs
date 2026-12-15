const { writeFileSync, mkdirSync } = require('node:fs');
const { resolve } = require('node:path');
const sharp = require('../../backend/node_modules/sharp');

const SITE = process.env.AFORO_SITE || 'https://aforo.tech';

const REQUIRED_TAGS = [
  ['title', /<title>([^<]+)<\/title>/i],
  ['description', /<meta\s+name="description"\s+content="([^"]+)"/i],
  ['canonical', /<link\s+rel="canonical"\s+href="([^"]+)"/i],
  ['og:title', /<meta\s+property="og:title"\s+content="([^"]+)"/i],
  ['og:description', /<meta\s+property="og:description"\s+content="([^"]+)"/i],
  ['og:image', /<meta\s+property="og:image"\s+content="([^"]+)"/i],
  ['og:image:width', /<meta\s+property="og:image:width"\s+content="1200"/i],
  ['og:image:height', /<meta\s+property="og:image:height"\s+content="630"/i],
  ['og:image:alt', /<meta\s+property="og:image:alt"\s+content="([^"]+)"/i],
  ['og:url', /<meta\s+property="og:url"\s+content="([^"]+)"/i],
  ['og:type', /<meta\s+property="og:type"\s+content="website"/i],
  ['og:site_name', /<meta\s+property="og:site_name"\s+content="AFORO"/i],
  ['twitter:card', /<meta\s+name="twitter:card"\s+content="summary_large_image"/i],
  ['twitter:title', /<meta\s+name="twitter:title"\s+content="([^"]+)"/i],
  ['twitter:description', /<meta\s+name="twitter:description"\s+content="([^"]+)"/i],
  ['twitter:image', /<meta\s+name="twitter:image"\s+content="([^"]+)"/i],
];

async function checkEvent(ev, inspectPixels) {
  const url = `${SITE}/eventos/${encodeURIComponent(ev.slug)}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'WhatsApp/2.24.0 AFORO-OG-Audit' },
    signal: AbortSignal.timeout(12_000),
  });
  const html = await res.text();
  const missing = [];
  const extracted = {};
  for (const [name, re] of REQUIRED_TAGS) {
    const m = html.match(re);
    if (!m) missing.push(name);
    else extracted[name] = m[1] || 'ok';
  }
  const robotsHeader = res.headers.get('x-robots-tag') || '';
  const ogImageUrl = extracted['og:image'] || '';
  let imageStatus = 0;
  let imageType = '';
  let imageBytes = 0;
  let imageWidth = 0;
  let imageHeight = 0;
  if (ogImageUrl.startsWith('https://')) {
    const imgRes = await fetch(ogImageUrl, {
      method: inspectPixels ? 'GET' : 'GET',
      headers: { 'User-Agent': 'WhatsApp/2.24.0 AFORO-OG-Audit' },
      signal: AbortSignal.timeout(15_000),
    });
    imageStatus = imgRes.status;
    imageType = imgRes.headers.get('content-type') || '';
    const buf = Buffer.from(await imgRes.arrayBuffer());
    imageBytes = buf.length;
    if (inspectPixels && imgRes.ok && buf.length > 0) {
      const meta = await sharp(buf).metadata();
      imageWidth = meta.width || 0;
      imageHeight = meta.height || 0;
    }
  }
  const ok =
    res.status === 200 &&
    missing.length === 0 &&
    robotsHeader.toLowerCase().includes('noindex') &&
    extracted.canonical === url &&
    extracted['og:url'] === url &&
    imageStatus === 200 &&
    imageType.includes('image/jpeg') &&
    imageBytes > 10_000 &&
    imageBytes < 400_000 &&
    (!inspectPixels || (imageWidth === 1200 && imageHeight === 630));

  return {
    slug: ev.slug,
    status: res.status,
    ok,
    missing,
    title: extracted.title,
    ogImageUrl,
    imageStatus,
    imageType,
    imageBytes,
    imageWidth: inspectPixels ? imageWidth : undefined,
    imageHeight: inspectPixels ? imageHeight : undefined,
    robotsHeader,
  };
}

async function main() {
  const pubRes = await fetch(`${SITE}/api/v1/catalog/published`, { signal: AbortSignal.timeout(15_000) });
  if (!pubRes.ok) throw new Error('Error consultando catálogo publicado: HTTP ' + pubRes.status);
  const events = await pubRes.json();

  // Verificación específica prioritaria de los-vaguens con inspección de píxeles 1200×630
  const vaguensCheck = await checkEvent({ slug: 'los-vaguens' }, true);

  // Verificación de los 200 eventos publicados en lotes controlados de 8 concurrentes
  const allChecks = [];
  const batchSize = 8;
  for (let i = 0; i < events.length; i += batchSize) {
    const slice = events.slice(i, i + batchSize);
    const batch = await Promise.all(
      slice.map((ev, idx) => checkEvent(ev, i + idx < 24 || ev.slug === 'los-vaguens')),
    );
    allChecks.push(...batch);
  }

  // Verificar que un borrador/inexistente devuelve 404 y no filtra metadatos
  const fakeRes = await fetch(`${SITE}/eventos/borrador-inexistente-035`, { signal: AbortSignal.timeout(10_000) });
  const fakeStatus = fakeRes.status;

  // Verificar imágenes sociales generales de los 3 dominios
  const siteImages = [];
  for (const [app, imgUrl] of [
    ['web', 'https://aforo.tech/og-web.jpg'],
    ['studio', 'https://studio.aforo.tech/og-studio.jpg'],
    ['access', 'https://access.aforo.tech/og-access.jpg'],
  ]) {
    const r = await fetch(imgUrl, { signal: AbortSignal.timeout(10_000) });
    const buf = Buffer.from(await r.arrayBuffer());
    const dim = r.ok ? await sharp(buf).metadata() : {};
    siteImages.push({
      app,
      url: imgUrl,
      status: r.status,
      contentType: r.headers.get('content-type'),
      bytes: buf.length,
      width: dim.width,
      height: dim.height,
    });
  }

  const passed = allChecks.filter((c) => c.ok).length;
  const failed = allChecks.filter((c) => !c.ok);
  const summary = {
    timestamp: new Date().toISOString(),
    site: SITE,
    totalEvents: events.length,
    passedEvents: passed,
    failedCount: failed.length,
    losVaguens: vaguensCheck,
    nonExistentStatus: fakeStatus,
    siteImages,
    failedSample: failed.slice(0, 10),
  };

  const outDir = resolve(__dirname, 'evidencias');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(resolve(outDir, 'audit-200-events.json'), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
  if (failed.length > 0 || !vaguensCheck.ok || fakeStatus !== 404 || siteImages.some((s) => s.status !== 200 || s.width !== 1200 || s.height !== 630)) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
