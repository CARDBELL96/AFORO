import assert from 'node:assert/strict';
import { mkdir, rename, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('../../node_modules/playwright');

const base = process.env.LAB_URL || 'http://127.0.0.1:4180';
const url = `${base}/#/claude-experience`;
const outDir = fileURLToPath(new URL('../test-results/claude-experience', import.meta.url));
await mkdir(outDir, { recursive: true });
const out = (name) => `${outDir}/${name}`;

const browser = await chromium.launch();
const errors = [];
const metrics = {};

try {
  // 1. Desktop 1440x900 con grabación real de interacción
  const desktopCtx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: out('video-tmp'), size: { width: 1280, height: 800 } },
  });
  const page = await desktopCtx.newPage();
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => { if (msg.type() === 'error') errors.push(`console: ${msg.text()}`); });
  page.on('request', (req) => {
    if (!req.url().startsWith(base + '/') && !req.url().startsWith('data:')) {
      errors.push(`external-request: ${req.url()}`);
    }
  });

  const t0 = performance.now();
  await page.goto(url);
  await page.locator('#ce-hero-heading').waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  metrics.desktopFirstPaintMs = Math.round(performance.now() - t0);

  // Verificar ausencia de desbordamiento horizontal
  const overflowDesktop = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflowDesktop <= 0, `Desbordamiento horizontal desktop: ${overflowDesktop}px`);
  metrics.overflowDesktopPx = overflowDesktop;

  // Captura 01: Portal cinematográfico
  await page.screenshot({ path: out('01-portal-desktop.png') });

  // Interacción con Acto II: Cartelera 3D CircularCarousel
  await page.getByRole('button', { name: '02 Cartelera 3D' }).click();
  await page.locator('.ce-carousel-box .circular-carousel[data-ready]').waitFor();
  await page.waitForTimeout(1700); // dejar terminar la intro 'rise'
  await page.screenshot({ path: out('02-cartelera-cylinder-desktop.png') });

  // Probar arrastre sobre CircularCarousel + cambio de preset a Órbita
  const box = await page.locator('.ce-carousel-box').boundingBox();
  assert.ok(box, 'Carousel bounding box missing');
  await page.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.5, { steps: 14 });
  await page.mouse.up();
  await page.waitForTimeout(600);

  await page.getByRole('button', { name: /02 Órbita/i }).click();
  await page.locator('.ce-carousel-box .circular-carousel[data-shape="orbit"][data-ready]').waitFor();
  await page.waitForTimeout(1600);
  await page.screenshot({ path: out('02-cartelera-orbita-desktop.png') });

  // Probar controles de pausa y vista lista accesible
  await page.getByRole('button', { name: /Pausar giro/i }).click();
  await page.getByRole('button', { name: /Ver como lista/i }).click();
  assert.equal(await page.locator('.ce-flat-card').count(), 10);
  await page.getByRole('button', { name: /Vista lista activa/i }).click();

  // Acto III: Experiencia Individual — comparar identidad Underground vs Jazz + Wallet 3D
  await page.getByRole('button', { name: '03 Identidad' }).click();
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'Costa Riot', exact: true }).click();
  await page.waitForTimeout(450);
  await page.screenshot({ path: out('03-identidad-underground-desktop.png') });

  await page.getByRole('button', { name: 'Jazz de Malecón', exact: true }).click();
  await page.waitForTimeout(450);
  // Verificar que el QR mantiene fondo #ffffff y trazo #000000
  const qrCheck = await page.evaluate(() => {
    const svg = document.querySelector('.ce-pass-qr-zone svg');
    if (!svg) return null;
    const rect = svg.querySelector('rect')?.getAttribute('fill');
    const path = svg.querySelector('path')?.getAttribute('fill');
    const box = svg.getBoundingClientRect();
    return { rect, path, width: Math.round(box.width), height: Math.round(box.height) };
  });
  assert.equal(qrCheck?.rect, '#ffffff');
  assert.equal(qrCheck?.path, '#000000');
  assert.ok((qrCheck?.width ?? 0) >= 90);
  metrics.qrCheck = qrCheck;
  await page.screenshot({ path: out('03-identidad-jazz-desktop.png') });

  // Acto IV: Perú en relieve + búsqueda sin acentos sobre 420 eventos DEMO
  await page.locator('#ce-territorio').scrollIntoViewIfNeeded();
  await page.waitForTimeout(450);
  await page.getByRole('button', { name: 'Cusco', exact: true }).first().click();
  await page.waitForTimeout(350);
  await page.screenshot({ path: out('04-territorio-desktop.png') });

  const searchInput = page.getByRole('searchbox');
  await searchInput.fill('electronica');
  await page.waitForTimeout(250);
  const filteredCount = await page.locator('.ce-result-item').count();
  assert.ok(filteredCount > 0, 'La búsqueda sin acentos debe devolver resultados');
  metrics.searchElectronicaVisible = filteredCount;

  // Acto V: Universo sonoro + footer
  await page.locator('#ce-sonido').scrollIntoViewIfNeeded();
  await page.waitForTimeout(450);
  await page.screenshot({ path: out('05-sonido-desktop.png') });

  const videoPath = await page.video()?.path();
  await desktopCtx.close();
  if (videoPath) {
    await rename(videoPath, out('interaction-desktop.webm'));
  }

  // 2. Móvil 390x844
  const mobileCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
  });
  const mPage = await mobileCtx.newPage();
  mPage.on('pageerror', (err) => errors.push(`mobile-pageerror: ${err.message}`));
  mPage.on('console', (msg) => { if (msg.type() === 'error') errors.push(`mobile-console: ${msg.text()}`); });

  await mPage.goto(url);
  await mPage.locator('#ce-hero-heading').waitFor();
  await mPage.evaluate(() => document.fonts.ready);
  await mPage.waitForTimeout(600);
  const overflowMobile = await mPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflowMobile <= 0, `Desbordamiento horizontal mobile: ${overflowMobile}px`);
  metrics.overflowMobilePx = overflowMobile;

  await mPage.screenshot({ path: out('01-portal-mobile.png') });
  await mPage.locator('#ce-cartelera').scrollIntoViewIfNeeded();
  await mPage.locator('.ce-carousel-box .circular-carousel[data-ready]').waitFor();
  await mPage.waitForTimeout(1600);
  await mPage.screenshot({ path: out('02-cartelera-mobile.png') });

  await mPage.locator('#ce-territorio').scrollIntoViewIfNeeded();
  await mPage.waitForTimeout(400);
  await mPage.screenshot({ path: out('04-territorio-mobile.png') });
  await mobileCtx.close();

  // 3. Reduced Motion
  const rmCtx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
  });
  const rmPage = await rmCtx.newPage();
  await rmPage.goto(url);
  await rmPage.locator('#ce-hero-heading').waitFor();
  assert.equal(await rmPage.locator('.ce-flat-card').count(), 10, 'Con reduced motion debe mostrarse la vista lista accesible');
  metrics.reducedMotionFallback = true;
  await rmCtx.close();

  assert.equal(errors.length, 0, `Errores detectados:\n${errors.join('\n')}`);
  await writeFile(out('report.json'), JSON.stringify({ url, passed: true, metrics, errors }, null, 2));
  console.log('CLAUDE_EXPERIENCE_BROWSER_OK', JSON.stringify(metrics));
} finally {
  await browser.close();
}
