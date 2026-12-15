import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';

const OUT = 'specs/024-web-visual-refinement/evidencias/estabilizacion';
const BASE = 'http://127.0.0.1:4173';

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {}
    await sleep(300);
  }
  throw new Error(`Preview server did not start at ${url}`);
}

async function measureVitals(page, url) {
  await page.addInitScript(() => {
    window.__vitals = { lcp: 0, cls: 0, fcp: 0 };
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (e.startTime > window.__vitals.lcp) window.__vitals.lcp = Math.round(e.startTime);
        }
      }).observe({ type: 'largest-contentful-paint', buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (!e.hadRecentInput) window.__vitals.cls += e.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          if (e.name === 'first-contentful-paint') window.__vitals.fcp = Math.round(e.startTime);
        }
      }).observe({ type: 'paint', buffered: true });
    } catch {}
  });

  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  return await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const imgs = [...document.querySelectorAll('img')];
    const lazyCount = imgs.filter(i => i.loading === 'lazy').length;
    const eagerCount = imgs.filter(i => i.loading === 'eager').length;
    const brokenImgs = imgs.filter(i => i.complete && i.naturalWidth === 0).length;
    const imgResources = performance.getEntriesByType('resource').filter(r => r.initiatorType === 'img');
    const imgBytes = imgResources.reduce((acc, r) => acc + (r.transferSize || r.encodedBodySize || 0), 0);
    return {
      domContentLoaded: Math.round(nav?.domContentLoadedEventEnd || 0),
      fcp: window.__vitals?.fcp || 0,
      lcp: window.__vitals?.lcp || 0,
      cls: Number((window.__vitals?.cls || 0).toFixed(4)),
      totalImgs: imgs.length,
      lazyCount,
      eagerCount,
      brokenImgs,
      imgTransferredKB: Math.round(imgBytes / 1024),
      overflowX: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
}

async function main() {
  await mkdir(OUT, { recursive: true });

  const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], {
    cwd: 'frontend',
    shell: true,
    stdio: 'pipe',
  });

  const errors = [];
  let browser;
  try {
    await waitForServer(BASE);
    browser = await chromium.launch();

    // 1. Desktop 1440x900 full visual + vitals walkthrough
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(`pageerror: ${e.message}`));
    page.on('console', m => { if (m.type() === 'error') errors.push(`console.error: ${m.text()}`); });

    const homeVitals = await measureVitals(page, `${BASE}/`);
    await page.screenshot({ path: `${OUT}/01-inicio-desktop.png` });

    // Catalog /eventos + first-card observation timing
    const t0 = Date.now();
    await page.goto(`${BASE}/eventos`, { waitUntil: 'domcontentloaded' });
    await page.locator('main .poster, main .aforo-event-card').first().waitFor({ timeout: 10000 });
    const firstCardMs = Date.now() - t0;
    const eventsVitals = await measureVitals(page, `${BASE}/eventos`);
    await page.screenshot({ path: `${OUT}/02-catalogo-desktop.png` });

    // Search overlay via '/' shortcut
    await page.keyboard.press('/');
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${OUT}/03-buscador.png` });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);

    // Escena Local
    const localVitals = await measureVitals(page, `${BASE}/escena-local`);
    await page.screenshot({ path: `${OUT}/04-escena-local.png` });

    // Event detail + back navigation check
    const detailVitals = await measureVitals(page, `${BASE}/eventos/the-1975-aforo-sessions`);
    await page.screenshot({ path: `${OUT}/05-detalle-evento.png` });
    await page.goBack({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    const backUrl = page.url();

    // Buyer profile
    await page.goto(`${BASE}/cuenta/perfil`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/06-perfil.png` });

    // Checkout
    await page.goto(`${BASE}/checkout`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${OUT}/07-checkout.png` });

    // Wallet modal (click "Mis entradas" button if visible)
    await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    const walletBtn = page.locator('button:has-text("Entradas"), button:has-text("Mis entradas"), button[aria-label*="entradas" i]').first();
    let walletOpened = false;
    if (await walletBtn.count()) {
      await walletBtn.click();
      await page.waitForTimeout(400);
      walletOpened = true;
      await page.screenshot({ path: `${OUT}/08-wallet.png` });
    }
    await ctx.close();

    // 2. Mobile 390x844 check
    const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mCtx.newPage();
    const mobileHome = await measureVitals(mPage, `${BASE}/`);
    await mPage.screenshot({ path: `${OUT}/09-inicio-mobile.png` });
    const mobileEvents = await measureVitals(mPage, `${BASE}/eventos`);
    await mPage.screenshot({ path: `${OUT}/10-catalogo-mobile.png` });
    await mCtx.close();

    // 3. prefers-reduced-motion: reduce check
    const rCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    const rPage = await rCtx.newPage();
    await rPage.goto(`${BASE}/`, { waitUntil: 'networkidle' });
    const reducedMotionMatch = await rPage.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    await rPage.goto(`${BASE}/eventos`, { waitUntil: 'networkidle' });
    await rCtx.close();

    const summary = {
      timestamp: new Date().toISOString(),
      firstCardObservedProductionMs: firstCardMs,
      homeVitals,
      eventsVitals,
      localVitals,
      detailVitals,
      backNavigationVerified: backUrl.includes('/escena-local'),
      walletOpened,
      mobileHome,
      mobileEvents,
      reducedMotionMatch,
      errorsCount: errors.length,
      errors,
    };

    await writeFile(`${OUT}/metrics.json`, JSON.stringify(summary, null, 2) + '\n');
    console.log('STABILIZE_VERIFY:', JSON.stringify(summary, null, 2));
  } finally {
    if (browser) await browser.close();
    server.kill('SIGTERM');
    process.exit(0);
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
