import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

// Playwright es una herramienta de verificación ya disponible en el workspace.
const require = createRequire(import.meta.url);
const { chromium } = require('../../node_modules/playwright');
const base = 'http://127.0.0.1:4180';
const output = new URL('../test-results/', import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const errors = [];
const remote = [];
const measurements = [];
const pages = [
  ['', 'portal'], ['cinematic-pulse', 'cinematic'], ['underground-culture', 'underground'],
  ['sound-motion', 'sound'], ['escena-local-original', 'escena'], ['event-experience', 'experiencias'],
  ['evento/atlas-nocturno', 'indie'], ['evento/frecuencia-cero', 'electronica'], ['evento/tierra-viva', 'cultural'],
];

try {
  const page = await browser.newPage();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => { if (!request.url().startsWith(base + '/')) remote.push(request.url()); });
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 960 });
    for (const [path, name] of pages) {
      await page.goto(base + '/#/' + path);
      await page.locator(`main[data-route="/${path}"]`).waitFor();
      await page.locator('h1').waitFor();
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, name + ' ' + width);
      if ([390, 1440].includes(width)) {
        await page.evaluate(() => Promise.allSettled([...document.querySelectorAll('main img[loading=eager]')].map(image => image.decode())));
        if (name === 'cinematic') await page.waitForFunction(() => {
          const clip = document.querySelector('.concept-hero h1')?.style.clipPath ?? '';
          return !clip || !/[1-9]/.test(clip);
        });
        await page.screenshot({ path: fileURLToPath(new URL(`${name}-${width}.png`, output)), animations: 'disabled' });
      }
    }
  }
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto(base);
  await page.locator('main[data-route="/"] h1').waitFor();
  await page.keyboard.press('Tab');
  await page.waitForFunction(() => ['A', 'BUTTON'].includes(document.activeElement?.tagName ?? ''));
  await page.getByRole('link', { name: 'Entrar a Cinematic Pulse' }).click();
  await page.waitForURL('**/#/cinematic-pulse');
  await page.locator('main[data-route="/cinematic-pulse"]').waitFor();
  assert.ok((await page.locator('h1').textContent()).includes('SIENTE'));
  await page.evaluate(() => window.scrollTo(0, 350));
  await page.waitForFunction(() => Boolean(document.querySelector('.pulse-photo img')?.getAttribute('style')?.includes('transform')));
  measurements.push({ cinematicScrollTransform: true });
  await page.getByRole('button', { name: 'Movimiento activo' }).click();
  await page.waitForFunction(() => !document.querySelector('.pulse-photo img')?.getAttribute('style')?.includes('transform'));
  await page.goto(base + '/#/sound-motion');
  const pathBefore = await page.locator('.wave polyline').first().getAttribute('points');
  await page.locator('input[type=range]').fill('130');
  assert.notEqual(await page.locator('.wave polyline').first().getAttribute('points'), pathBefore);
  await page.goto(base + '/#/underground-culture');
  await page.getByRole('button', { name: 'Indie', exact: true }).click();
  assert.equal(await page.locator('.festival-rail .event-card').count(), 2);
  await page.locator('.festival-rail a').first().click();
  await page.waitForURL('**/#/evento/atlas-nocturno');
  await page.goto(base + '/#/escena-local-original');
  await page.getByLabel('Ciudad').selectOption('Cusco');
  await page.getByRole('button', { name: 'Casa del Río' }).click();
  assert.equal(await page.locator('.map-layout .event-card strong').textContent(), 'Río adentro');
  await page.getByLabel('Género').selectOption('Indie');
  await page.getByRole('status').filter({ hasText: 'No hay fechas' }).waitFor();
  await page.goto(base + '/#/evento/frecuencia-cero');
  const qr = page.getByRole('img', { name: 'QR de muestra sin validez' });
  const original = await qr.locator('path').getAttribute('d');
  await page.getByRole('button', { name: 'Personalizar' }).click();
  await page.getByLabel('Dirección artística').selectOption('festival-chronicle');
  await page.getByLabel('Portada').selectOption('culture');
  await page.getByLabel(/^Entrada/).selectOption('festival-pass');
  await page.getByRole('button', { name: 'Bajar Artistas' }).click();
  assert.equal(await page.locator('[data-section]').first().getAttribute('data-section'), 'story');
  assert.equal(await qr.locator('path').getAttribute('d'), original);
  if (await page.getByRole('button', { name: 'Movimiento pausado' }).count()) {
    await page.getByRole('button', { name: 'Movimiento pausado' }).click();
  }
  await page.emulateMedia({ reducedMotion: 'reduce' });
  assert.equal(await page.getByRole('button', { name: 'Movimiento reducido' }).isDisabled(), true);
  assert.equal(await page.locator('.event-cover').evaluate(element => getComputedStyle(element).animationName), 'none');
  await page.goto(base + '/creditos.html');
  await page.getByRole('heading', { name: 'Créditos visuales' }).waitFor();
  await page.goto(base);
  const timing = await page.evaluate(() => {
    const navigation = performance.getEntriesByType('navigation')[0];
    return { dclMs: Math.round(navigation.domContentLoadedEventEnd), resources: performance.getEntriesByType('resource').length };
  });
  const fallback = await browser.newPage();
  await fallback.addInitScript(() => { Object.defineProperty(document, 'startViewTransition', { value: undefined }); });
  await fallback.goto(base + '/#/underground-culture');
  await fallback.locator('.festival-rail a').first().click();
  await fallback.locator('main[data-route="/evento/atlas-nocturno"] h1').waitFor();
  await fallback.close();
  assert.deepEqual(errors, []);
  assert.deepEqual(remote, []);
  await writeFile(new URL('resultado.json', output), JSON.stringify({ passed: true, checks: 54, captures: 18, errors, remote, measurements, timing }, null, 2));
  await writeFile(new URL('index.html', output), `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Evidencias · AFORO Creative Lab</title><style>body{background:#101114;color:#f2efe6;font:1rem/1.5 system-ui;margin:2rem}a{color:#dcf879}li{margin:.5rem 0}</style><h1>AFORO Creative Lab</h1><p>54 comprobaciones responsive y 18 capturas de Chromium.</p><ul>${pages.map(([, name]) => `<li>${name} · <a href="${name}-1440.png">Escritorio</a> · <a href="${name}-390.png">Móvil</a></li>`).join('')}</ul><a href="resultado.json">Resultado JSON</a></html>`);
  console.log('54 comprobaciones responsive, 18 capturas y recorridos funcionales aprobados.');
} finally {
  await browser.close();
}
