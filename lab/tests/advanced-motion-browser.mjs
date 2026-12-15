import assert from 'node:assert/strict';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('../../node_modules/playwright');
const base = 'http://127.0.0.1:4180';
const routes = ['advanced-motion', 'cinematic-portal', 'react-bits-lab', 'liquid-transitions', 'peru-inmersivo', 'wallet-3d', 'sound-universe', 'motion-composition'];
const artifact = name => fileURLToPath(new URL(`../test-results/advanced-motion/${name}`, import.meta.url));
await mkdir(artifact(''), { recursive: true });
const browser = await chromium.launch();
const errors = [];
const samples = [];
try {
  for (const [width, height] of [[1440, 960], [390, 844], [360, 800], [768, 1024]]) {
    const record = width === 1440;
    const context = await browser.newContext({ viewport: { width, height }, hasTouch: width < 500,
      ...(record ? { recordVideo: { dir: artifact('video'), size: { width: 960, height: 640 } } } : {}) });
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('request', request => { if (!request.url().startsWith(base + '/')) errors.push(request.url()); });
    for (const route of routes) {
      const start = performance.now();
      await page.goto(base + '/#/' + route);
      await page.locator(`main[data-route="/${route}"] h1`).waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => !document.documentElement.matches(':active-view-transition'));
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${route} at ${width}`);
      samples.push({ route, width, navigationToHeadingMs: Math.round(performance.now() - start) });
      if ([1440, 390].includes(width)) {
        if (route === 'react-bits-lab') {
          await page.locator('.am-carousel .circular-carousel[data-ready]').waitFor();
          // Allow the 1.4 s rise choreography to finish before capturing its resting state.
          await page.waitForTimeout(1550);
        }
        await page.screenshot({ path: artifact(`${route}-${width}.png`), fullPage: route === 'wallet-3d' });
      }
      if (route === 'cinematic-portal' && record) {
        await page.mouse.wheel(0, 490);
        await page.waitForFunction(() => +document.querySelector('.am-portal').style.getPropertyValue('--travel') > .4);
        await page.screenshot({ path: artifact('cinematic-portal-scroll.png') });
      }
      if (route === 'react-bits-lab') {
        for (const preset of ['orbit', 'wheel', 'panorama', 'cylinder']) {
          await page.getByRole('button', { name: preset, exact: true }).click();
          await page.waitForFunction(name => document.querySelector('.circular-carousel').dataset.shape === name, preset);
          if (record || width === 390) await page.screenshot({ path: artifact(`carrusel-${preset}-${width}.png`) });
        }
        if (width === 390) {
          const carousel = page.getByRole('region', { name: 'Carrusel de afiches' });
          await carousel.scrollIntoViewIfNeeded();
          const stage = await carousel.boundingBox();
          const client = await context.newCDPSession(page);
          const y = Math.round(stage.y + stage.height / 2);
          const x = Math.round(stage.x + stage.width * .82);
          await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
          for (let offset = 25; offset <= 225; offset += 25) {
            await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x - offset, y }] });
          }
          await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          await page.waitForFunction(() => !document.querySelector('.am-universe-caption').textContent.includes('Atlas nocturno'));
          await client.detach();
        }
        if (record) {
          const carousel = page.getByRole('region', { name: 'Carrusel de afiches' });
          await carousel.focus();
          await page.keyboard.press('End');
          await page.waitForFunction(() => !document.querySelector('.am-universe-caption').textContent.includes('Atlas nocturno'));
          const stage = await carousel.boundingBox();
          await page.mouse.move(stage.x + stage.width * .6, stage.y + stage.height / 2);
          await page.mouse.down();
          await page.mouse.move(stage.x + stage.width * .2, stage.y + stage.height / 2, { steps: 12 });
          await page.mouse.up();
          await page.getByRole('button', { name: 'Reproducir giro' }).click();
          await page.getByRole('button', { name: 'Pausar giro' }).click();
          await page.locator('.am-ticket-link').click();
          await page.waitForURL('**/#/evento/*');
        }
      }
      if (route === 'liquid-transitions') {
        const slider = page.getByRole('slider', { name: 'Revelar fotografía' });
        await slider.focus(); await page.keyboard.press('End');
        assert.equal(await slider.inputValue(), '100');
      }
      if (route === 'peru-inmersivo') {
        const selector = page.getByLabel('Territorio');
        assert.equal(await selector.locator('option').count(), 26);
        await selector.selectOption('Lima Provincias');
        assert.equal(await page.locator('.am-territory strong').textContent(), 'Huacho');
      }
      if (route === 'wallet-3d') {
        const qr = page.locator('.am-code svg');
        const path = await qr.locator('path').getAttribute('d');
        await page.getByRole('button', { name: 'Girar afiche' }).click();
        await page.getByLabel('Evento').selectOption('1');
        assert.equal(await qr.locator('path').getAttribute('d'), path);
      }
      if (route === 'sound-universe') {
        const path = page.locator('.am-sound polyline').first();
        const before = await path.getAttribute('points');
        await page.getByRole('slider', { name: 'Frecuencia' }).focus();
        await page.keyboard.press('End');
        assert.notEqual(await path.getAttribute('points'), before);
      }
    }
    const video = page.video();
    await context.close();
    if (video) await rename(await video.path(), artifact('interacciones.webm'));
  }
  const reduced = await browser.newPage({ reducedMotion: 'reduce' });
  await reduced.goto(base + '/#/motion-composition');
  await reduced.locator('.am-list[open]').waitFor();
  assert.equal(await reduced.locator('.circular-carousel').count(), 0);
  assert.equal(await reduced.locator('.am-portal-stage').evaluate(node => getComputedStyle(node).position), 'relative');
} finally {
  await browser.close();
}
await writeFile(artifact('resultado.json'), JSON.stringify({ browser: 'Chromium', samples, errors }, null, 2));
assert.deepEqual(errors, []);
const evidence = [...routes, 'carrusel-cylinder', 'carrusel-orbit', 'carrusel-wheel', 'carrusel-panorama'];
await writeFile(artifact('index.html'), `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>AFORO · Advanced Motion Lab</title><style>body{margin:2rem auto;padding:0 1rem;max-width:62rem;background:#111014;color:#f5eedc;font:1rem/1.5 system-ui}a{color:#d8f36a}li{margin:.4rem 0}video{width:100%}</style><h1>Advanced Motion Lab</h1><video controls preload="metadata" src="interacciones.webm"></video><ul>${evidence.map(route => `<li>${route} · <a href="${route}-1440.png">Escritorio</a> · <a href="${route}-390.png">Móvil</a></li>`).join('')}</ul><a href="cinematic-portal-scroll.png">Portal durante el desplazamiento</a> · <a href="resultado.json">Resultados Chromium</a></html>`);
console.log(`${samples.length} comprobaciones responsive, cuatro presets y movimiento reducido.`);

