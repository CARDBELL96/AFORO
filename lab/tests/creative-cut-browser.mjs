import assert from 'node:assert/strict';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('../../node_modules/playwright');
const output = new URL('../test-results/master/', import.meta.url);
const artifact = name => fileURLToPath(new URL(name, output));
const base = 'http://127.0.0.1:4180';
const widths = [360, 390, 768, 1024, 1440, 1920];
const errors = [];
const external = [];
const failedResponses = [];
const sizes = [];
await mkdir(output, { recursive: true });
const browser = await chromium.launch();
const monitor = page => {
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('request', request => { if (!request.url().startsWith(base + '/')) external.push(request.url()); });
  page.on('response', response => { if (response.status() >= 400) failedResponses.push(response.url()); });
};

try {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  monitor(page);
  for (const width of widths) {
    await page.setViewportSize({ width, height: width < 700 ? 844 : 960 });
    await page.goto(base + '/#/corte-creativo');
    const hero = page.locator('.cut-image');
    await hero.evaluate(image => image.decode());
    assert.equal(await hero.evaluate(image => image.style.transform), '');
    const capture = [390, 1440].includes(width);
    if (capture) await page.screenshot({ path: artifact(`hero-${width}.png`) });
    const enter = page.getByRole('button', { name: 'Entrar a la cartelera' });
    await enter.focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement?.className), 'cut-interlude');
    await page.getByRole('button', { name: /Frecuencia cero/ }).focus();
    await page.keyboard.press('Space');
    assert.equal(await page.getByRole('button', { name: /Frecuencia cero/ }).getAttribute('aria-pressed'), 'true');
    await page.locator('.cut-poster img').evaluate(image => image.decode());
    if (capture) await page.locator('.cut-interlude').screenshot({ path: artifact(`cartelera-${width}.png`) });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Cartelera: ${width}px`);
    await page.getByRole('link', { name: /Ver ficha de Frecuencia cero/ }).click();
    await page.locator('main[data-route="/evento/frecuencia-cero"] h1').waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `Ficha: ${width}px`);
    if (capture) await page.screenshot({ path: artifact(`ficha-${width}.png`) });
    sizes.push(width);
  }
  const context = await browser.newContext({
    viewport: { width: 1440, height: 960 }, recordVideo: { dir: artifact('video/'), size: { width: 1200, height: 800 } },
  });
  const demo = await context.newPage();
  monitor(demo);
  await demo.goto(base + '/#/corte-creativo');
  const hero = demo.locator('.cut-image');
  await hero.evaluate(image => image.decode());
  await demo.waitForFunction(() => document.querySelector('.cut-seam').style.transform !== '');
  const initial = await hero.evaluate(image => image.style.transform);
  await demo.mouse.wheel(0, 520);
  await demo.waitForFunction(previous => document.querySelector('.cut-image').style.transform !== previous, initial);
  await demo.screenshot({ path: artifact('transicion-1440.png') });
  await demo.getByRole('button', { name: /Tierra viva/ }).click();
  await demo.getByRole('link', { name: /Ver ficha de Tierra viva/ }).click();
  await demo.locator('main[data-route="/evento/tierra-viva"] h1').waitFor();
  await demo.goto(base + '/#/corte-creativo');
  await demo.getByRole('button', { name: 'Movimiento activo' }).click();
  await demo.waitForFunction(() => document.querySelector('.cut-image').style.transform === '');
  const video = demo.video();
  await context.close();
  await rename(await video.path(), artifact('recorrido.webm'));
} finally {
  await browser.close();
}

const result = { widths: sizes, scenarios: ['teclado', 'selección', 'ficha', 'scroll animado', 'movimiento reducido', 'pausa'], errors, external, failedResponses };
await writeFile(artifact('resultado.json'), JSON.stringify(result, null, 2));
assert.deepEqual(errors, []);
assert.deepEqual(external, []);
assert.deepEqual(failedResponses, []);
console.log(JSON.stringify(result));
