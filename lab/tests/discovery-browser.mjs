import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('../../node_modules/playwright');
const base = 'http://127.0.0.1:4180';
const output = new URL('../test-results/1.1/', import.meta.url);
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const routes = [['experiencia', 'hibrida'], ['buscar', 'buscador'], ['escena-local', 'escena'],
  ['evento/lab-5-1', 'ficha'], ['cinematic-pulse', 'cinematic-original']];
const errors = [];
const external = [];
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => { if (!request.url().startsWith(base + '/')) external.push(request.url()); });
  const open = async path => {
    await page.goto(base + '/#/' + path);
    await page.locator(`main[data-route="/${path}"] h1`).waitFor();
  };
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 960 });
    for (const [path, name] of routes) {
      await open(path);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: ${width}px`);
      if ([390, 1440].includes(width)) {
        if (name === 'cinematic-original') await page.waitForFunction(() => {
          const clip = document.querySelector('.concept-hero h1')?.style.clipPath ?? '';
          return !clip || !/[1-9]/.test(clip);
        });
        await page.evaluate(() => Promise.allSettled([...document.querySelectorAll('main img[loading=eager]')].map(image => image.decode())));
        await page.screenshot({ path: fileURLToPath(new URL(`${name}-${width}.png`, output)), animations: 'disabled' });
      }
    }
  }
  await open('experiencia');
  const graphic = page.locator('.atlas-frequency polyline');
  const initialWave = await graphic.getAttribute('points');
  await page.locator('.atlas-frequency input').fill('80');
  assert.notEqual(await graphic.getAttribute('points'), initialWave);
  await page.getByRole('link', { name: 'Explorar cartelera' }).click();
  await page.locator('main[data-route="/buscar"]').waitFor();
  assert.equal(await page.locator('.atlas-title output').textContent(), '420 eventos demo');
  assert.equal(await page.locator('.atlas-card').count(), 12);
  await page.getByRole('button', { name: 'Siguiente' }).click();
  assert.match(await page.locator('.atlas-pagination').innerText(), /2 de 35/);
  const search = page.getByRole('combobox', { name: 'Buscar eventos' });
  const started = performance.now();
  await search.fill('huanuco');
  await page.locator('.atlas-title output').filter({ hasNotText: '420' }).waitFor();
  const searchMs = Math.round(performance.now() - started);
  assert.ok(await page.locator('.atlas-card').count() > 0);
  await search.press('ArrowDown');
  assert.ok(await search.getAttribute('aria-activedescendant'));
  await search.press('Enter');
  assert.equal(await search.inputValue(), 'Huánuco');
  await search.fill('');
  assert.equal(await page.getByRole('listbox', { name: 'Sugerencias' }).getByRole('option', { name: 'Huánuco', exact: true }).count(), 1);
  await search.fill('aaaaaa-zzzzzz');
  await page.getByText('No encontramos eventos con estos filtros.').waitFor();
  await page.getByRole('button', { name: 'Restablecer filtros' }).click();
  assert.equal(await page.locator('.atlas-title output').textContent(), '420 eventos demo');
  await page.getByLabel('Departamento o Callao').selectOption('Callao');
  await page.getByLabel('Precio máximo').selectOption('50');
  assert.ok(await page.locator('.atlas-card').count() < 16);
  await open('escena-local');
  assert.equal(await page.locator('h1').textContent(), 'Ayacucho');
  await page.getByRole('button', { name: 'Ver mapa' }).click();
  const marker = page.locator('.atlas-marker:not([disabled])').first();
  const groupSize = Number(await marker.locator('b').textContent());
  await marker.click();
  assert.equal(await page.locator('.atlas-title output').textContent(), `${groupSize} eventos demo`);
  await page.screenshot({ path: fileURLToPath(new URL('mapa-1920.png', output)), animations: 'disabled' });
  await page.getByLabel('Distancia simulada').selectOption('2');
  await page.getByRole('button', { name: 'Ver lista' }).click();
  await page.locator('.atlas-card a').first().click();
  await page.locator('.event-experience').waitFor();
  const qr = page.locator('.ticket svg path');
  const specimen = await qr.getAttribute('d');
  await page.getByRole('button', { name: 'Personalizar' }).click();
  await page.getByLabel('Dirección artística').selectOption('editorial-poster');
  await page.getByLabel('Presentación de artistas').selectOption('spotlight');
  await page.getByLabel('Tratamiento fotográfico').selectOption('monochrome');
  assert.equal(await qr.getAttribute('d'), specimen);
  assert.equal(await page.locator('.lineup-spotlight').count(), 1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open('experiencia');
  assert.equal(await page.locator('.atlas-hero-photo img').evaluate(element => getComputedStyle(element).animationName), 'none');
  assert.deepEqual(errors, []);
  assert.deepEqual(external, []);
  await writeFile(new URL('resultado.json', output), JSON.stringify({ passed: true, routes: routes.length, responsiveChecks: 30, screenshots: 11, searchRoundTripMs: searchMs, errors, external }, null, 2));
  await writeFile(new URL('index.html', output), `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AFORO Experience 1.1</title><style>body{background:#161716;color:#f2efe6;font:1rem/1.5 system-ui;margin:2rem}a{color:#d7f57a}li{margin:.5rem 0}</style><h1>Creative Lab 1.1 · Comparación visual</h1><ul>${routes.map(([, name]) => `<li>${name} · <a href="${name}-1440.png">Escritorio</a> · <a href="${name}-390.png">Móvil</a></li>`).join('')}</ul><a href="mapa-1920.png">Mapa conceptual</a> · <a href="resultado.json">Resultados JSON</a></html>`);
  console.log(`30 comprobaciones responsive, 11 capturas y recorrido 1.1 aprobado. Búsqueda medida en ${searchMs} ms.`);
} finally {
  await browser.close();
}


