import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('../../node_modules/playwright');

const base = (process.env.TARGET_URL || '').replace(/\/+$/, '');
const tag = process.env.TARGET_TAG || 'remote';
if (!base.startsWith('https://')) {
  throw new Error('Define TARGET_URL con una URL HTTPS de Vercel.');
}

const outDir = fileURLToPath(
  new URL('../../specs/022-aforo-web-2-0-integration-deploy/evidencias', import.meta.url),
);
await mkdir(outDir, { recursive: true });

const routes = [
  '/',
  '/eventos',
  '/escena-local',
  '/cuenta/ingresar',
  '/legal/aviso-legal',
  '/media/regions/reg-amazonas.jpg',
  '/media/claude/city-lima.jpg',
  '/api/v1/catalog/published',
  '/api/v1/identity/profile',
  '/api/v1/payments/mercado-pago',
];

const httpChecks = {};
for (const r of routes) {
  const res = await fetch(base + r);
  const entry = { status: res.status, contentType: res.headers.get('content-type') };
  if (r === '/') {
    entry.csp = res.headers.get('content-security-policy');
    entry.permissionsPolicy = res.headers.get('permissions-policy');
    entry.hsts = res.headers.get('strict-transport-security');
    entry.xfo = res.headers.get('x-frame-options');
  }
  if (r === '/api/v1/catalog/published' && res.ok) {
    const data = await res.json();
    entry.publishedEventsCount = Array.isArray(data) ? data.length : -1;
  }
  if (r === '/api/v1/payments/mercado-pago' && res.ok) {
    entry.mercadoPago = await res.json();
  }
  httpChecks[r] = entry;
}

// Verificar CORS desde API Core hacia el origen
const corsRes = await fetch('https://aforo-api-core.orangecliff-3520dd26.westus.azurecontainerapps.io/api/v1/catalog/published', {
  method: 'OPTIONS',
  headers: { Origin: base, 'Access-Control-Request-Method': 'GET' },
});
const corsCheck = {
  status: corsRes.status,
  allowOrigin: corsRes.headers.get('access-control-allow-origin'),
};

console.log('REMOTE_HTTP', JSON.stringify({ tag, httpChecks, corsCheck }));

assert.equal(httpChecks['/'].status, 200, 'Home debe responder HTTP 200');
assert.equal(httpChecks['/eventos'].status, 200, '/eventos debe responder HTTP 200');
assert.equal(httpChecks['/escena-local'].status, 200, '/escena-local debe responder HTTP 200');
assert.equal(httpChecks['/cuenta/ingresar'].status, 200, '/cuenta/ingresar debe responder HTTP 200');
assert.equal(httpChecks['/legal/aviso-legal'].status, 200, '/legal/aviso-legal debe responder HTTP 200');
assert.equal(httpChecks['/media/regions/reg-amazonas.jpg'].status, 200, 'Panorámica regional debe responder HTTP 200');
assert.equal(httpChecks['/media/claude/city-lima.jpg'].status, 200, 'Panorámica Lima debe responder HTTP 200');
assert.equal(httpChecks['/api/v1/catalog/published'].status, 200, 'Proxy API Core /catalog/published debe responder HTTP 200');
assert.ok(httpChecks['/api/v1/catalog/published'].publishedEventsCount >= 20, 'API Core debe devolver los 20 eventos publicados');
assert.equal(httpChecks['/api/v1/identity/profile'].status, 401, '/identity/profile sin sesión debe devolver 401');
assert.ok(httpChecks['/'].permissionsPolicy?.includes('geolocation=(self)'), 'Permissions-Policy debe habilitar geolocation=(self)');

const browser = await chromium.launch();
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') {
      const txt = m.text();
      // /api/v1/identity/profile sin sesión devuelve 401 esperado en el arranque de SessionProvider
      if (!txt.includes('401')) errors.push('console: ' + txt);
    }
  });
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('/identity/profile') && !res.url().includes('favicon')) {
      errors.push(`http-${res.status()}: ${res.url()}`);
    }
  });

  await page.goto(base, { waitUntil: 'networkidle' });
  await page.locator('#hero-h').waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);

  const heroTitle = (await page.locator('#hero-h').textContent())?.trim();
  const hasLoginBtn = (await page.locator('.account-guest__login').count()) > 0;
  const hasLabLink = (await page.locator('header a', { hasText: /Lab/i }).count()) > 0;
  assert.equal(hasLoginBtn, true, 'Debe mostrar acceso real de Iniciar sesión conectado a Identity');
  assert.equal(hasLabLink, false, 'No debe mostrar enlace al Lab en producción');

  await page.screenshot({ path: `${outDir}/${tag}-hero-desktop.png` });

  // Verificar carrusel 3D y 3 presets sin Wheel
  const trending = page.locator('#tendencia');
  await trending.scrollIntoViewIfNeeded();
  await page.waitForTimeout(800);
  assert.equal(await trending.locator('.w15-presets__btn').count(), 3);
  assert.equal(await trending.getByRole('button', { name: 'Wheel' }).count(), 0);

  // Verificar directorio panorámico unificado (6 + 20 = 26)
  const cities = page.locator('#ciudades');
  await cities.scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await cities.locator('.w16-dir-toggle').click();
  await page.waitForTimeout(650);
  const totalStrips = await cities.locator('.w16-pano-strip').count();
  assert.equal(totalStrips, 26);

  // Verificar Escena Local con carga directa de ruta SPA
  await page.goto(`${base}/escena-local`, { waitUntil: 'networkidle' });
  await page.locator('[data-scene-level="1"]').waitFor({ timeout: 15000 });
  const overflowScene = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflowScene <= 1);
  await page.screenshot({ path: `${outDir}/${tag}-escena-local-desktop.png` });

  // Verificar cuenta y detalle de evento real
  await page.goto(`${base}/eventos/the-1975-aforo-sessions`, { waitUntil: 'networkidle' });
  await page.locator('h1').waitFor({ timeout: 15000 });
  const detailIdentity = await page.locator('article.w11-detail').getAttribute('data-identity');
  assert.ok(detailIdentity);

  // Verificar móvil 390px sin overflow
  const mPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mPage.goto(base, { waitUntil: 'networkidle' });
  await mPage.locator('#hero-h').waitFor({ timeout: 15000 });
  const mobileOverflow = await mPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(mobileOverflow <= 1, `Desborde móvil 390px: ${mobileOverflow}px`);
  await mPage.screenshot({ path: `${outDir}/${tag}-hero-390-mobile.png` });
  await mPage.close();

  assert.equal(errors.length, 0, `Errores detectados en ${tag}:\n${errors.join('\n')}`);

  const report = {
    ok: true,
    tag,
    base,
    httpChecks,
    corsCheck,
    browser: { heroTitle, hasLoginBtn, totalStrips, detailIdentity, overflowScene, mobileOverflow, errors },
  };
  await writeFile(`${outDir}/${tag}-verify.json`, JSON.stringify(report, null, 2));
  console.log(`REMOTE_VERIFY_OK_${tag.toUpperCase()}`, JSON.stringify(report.browser));
} finally {
  await browser.close();
}
