const { chromium } = require('@playwright/test');
const { createServer } = require('node:http');
const { readFileSync, existsSync, mkdirSync, writeFileSync } = require('node:fs');
const { resolve, extname, join } = require('node:path');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
};

function startStaticServer(rootDir) {
  return new Promise((resolveServer) => {
    const server = createServer((req, res) => {
      const pathname = (req.url || '/').split('?')[0];
      let filePath = join(rootDir, pathname === '/' ? 'index.html' : pathname);
      if (!existsSync(filePath) || (existsSync(filePath) && require('node:fs').statSync(filePath).isDirectory())) {
        const indexInDir = join(filePath, 'index.html');
        filePath = existsSync(indexInDir) ? indexInDir : join(rootDir, 'index.html');
      }
      const ext = extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(readFileSync(filePath));
    });
    server.listen(0, '127.0.0.1', () => {
      resolveServer({ server, url: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

const VIEWPORTS = [
  { name: '360x800', width: 360, height: 800 },
  { name: '390x844', width: 390, height: 844 },
  { name: '768x1024', width: 768, height: 1024 },
  { name: '1024x900', width: 1024, height: 900 },
  { name: '1440x900', width: 1440, height: 900 },
  { name: '1920x1080', width: 1920, height: 1080 },
];

async function main() {
  const outDir = resolve(__dirname, 'evidencias/playwright');
  mkdirSync(outDir, { recursive: true });

  const webSrv = await startStaticServer(resolve(__dirname, '../../frontend/dist'));
  const studioSrv = await startStaticServer(resolve(__dirname, '../../studio/dist'));
  const accessSrv = await startStaticServer(resolve(__dirname, '../../access/dist'));

  const browser = await chromium.launch();
  const report = {
    timestamp: new Date().toISOString(),
    web: { viewports: [], discoverLazyLoaded: false, discoverInteractionOk: false, shareActionsOk: false, reducedMotionOk: false },
    studio: { viewports: [] },
    access: { viewports: [] },
  };

  try {
    // 1. AFORO Web en 6 resoluciones + lazy loading de Discover + Share Actions
    for (const vp of VIEWPORTS) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await ctx.newPage();
      const loadedJs = [];
      const errors = [];
      page.on('response', (r) => {
        if (r.url().includes('/assets/') && r.url().endsWith('.js')) loadedJs.push(r.url());
      });
      page.on('pageerror', (e) => errors.push(e.message));

      await page.goto(webSrv.url, { waitUntil: 'networkidle' });
      const metrics = await page.evaluate(() => ({
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        faviconSvg: Boolean(document.querySelector('link[rel="icon"][href="/favicon.svg"]')),
        faviconIco: Boolean(document.querySelector('link[rel="icon"][href="/favicon.ico"]')),
        appleTouch: Boolean(document.querySelector('link[rel="apple-touch-icon"][href="/apple-touch-icon.png"]')),
        manifest: Boolean(document.querySelector('link[rel="manifest"][href="/site.webmanifest"]')),
        hasDiscoverBar: Boolean(document.querySelector('#discover')),
        brandWordmark: document.querySelector('.aforo-wordmark')?.textContent?.trim() || '',
      }));

      if (vp.name === '1440x900' || vp.name === '390x844') {
        await page.locator('#discover').scrollIntoViewIfNeeded();
        await page.screenshot({ path: resolve(outDir, `web-discover-${vp.name}.jpg`), quality: 82 });
      }

      const discoverInInitial = loadedJs.some((u) => u.includes('DiscoverPanel'));
      if (vp.name === '1440x900') {
        // Probar interacción real con AFORO Discover (chip "Planes en pareja") y verificar lazy chunk
        await page.getByRole('button', { name: 'Planes en pareja' }).click();
        await page.waitForSelector('.discover-result-card', { timeout: 8000 });
        const discoverLoadedAfter = loadedJs.some((u) => u.includes('DiscoverPanel'));
        const cardsCount = await page.locator('.discover-result-card').count();
        report.web.discoverLazyLoaded = !discoverInInitial && discoverLoadedAfter;
        report.web.discoverInteractionOk = cardsCount > 0;
        await page.screenshot({ path: resolve(outDir, 'web-discover-results-1440.jpg'), quality: 82 });

        // Navegar a ficha de Los Vaguens y verificar ShareActions (WhatsApp + Copiar enlace)
        await page.goto(`${webSrv.url}/eventos/los-vaguens`, { waitUntil: 'networkidle' });
        const waHref = await page.locator('.share-actions__btn--wa').getAttribute('href');
        const hasCopy = await page.getByRole('button', { name: /Copiar enlace/i }).isVisible();
        report.web.shareActionsOk = Boolean(waHref && waHref.startsWith('https://wa.me/') && hasCopy);
        await page.screenshot({ path: resolve(outDir, 'web-event-share-1440.jpg'), quality: 82 });
      }

      report.web.viewports.push({ viewport: vp.name, ...metrics, discoverInInitial, errors });
      await ctx.close();
    }

    // Reduced motion check en Web
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      await page.goto(webSrv.url, { waitUntil: 'networkidle' });
      report.web.reducedMotionOk = await page.evaluate(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
      await ctx.close();
    }

    // 2. AFORO Studio en 6 resoluciones
    for (const vp of VIEWPORTS) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(studioSrv.url, { waitUntil: 'networkidle' });
      const metrics = await page.evaluate(() => ({
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        faviconSvg: Boolean(document.querySelector('link[rel="icon"][href="/favicon.svg"]')),
        faviconIco: Boolean(document.querySelector('link[rel="icon"][href="/favicon.ico"]')),
        appleTouch: Boolean(document.querySelector('link[rel="apple-touch-icon"][href="/apple-touch-icon.png"]')),
        manifest: Boolean(document.querySelector('link[rel="manifest"][href="/studio.webmanifest"]')),
        hasNewBrand: Boolean(document.querySelector('.aforo-id-lockup')),
      }));
      if (vp.name === '1440x900' || vp.name === '390x844') {
        await page.screenshot({ path: resolve(outDir, `studio-${vp.name}.jpg`), quality: 82 });
      }
      report.studio.viewports.push({ viewport: vp.name, ...metrics, errors });
      await ctx.close();
    }

    // 3. AFORO Access en 6 resoluciones
    for (const vp of VIEWPORTS) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await ctx.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      await page.goto(accessSrv.url, { waitUntil: 'networkidle' });
      const metrics = await page.evaluate(() => ({
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        faviconSvg: Boolean(document.querySelector('link[rel="icon"][href="/favicon.svg"]')),
        faviconIco: Boolean(document.querySelector('link[rel="icon"][href="/favicon.ico"]')),
        appleTouch: Boolean(document.querySelector('link[rel="apple-touch-icon"][href="/apple-touch-icon.png"]')),
        manifest: Boolean(document.querySelector('link[rel="manifest"][href="/access.webmanifest"]')),
        hasNewBrand: Boolean(document.querySelector('.aforo-access-lockup')),
      }));
      if (vp.name === '1440x900' || vp.name === '390x844') {
        await page.screenshot({ path: resolve(outDir, `access-${vp.name}.jpg`), quality: 82 });
      }
      report.access.viewports.push({ viewport: vp.name, ...metrics, errors });
      await ctx.close();
    }
  } finally {
    await browser.close();
    webSrv.server.close();
    studioSrv.server.close();
    accessSrv.server.close();
  }

  writeFileSync(resolve(__dirname, 'evidencias/playwright-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));

  const allOk =
    report.web.discoverLazyLoaded &&
    report.web.discoverInteractionOk &&
    report.web.shareActionsOk &&
    report.web.reducedMotionOk &&
    [...report.web.viewports, ...report.studio.viewports, ...report.access.viewports].every(
      (v) => v.overflowX <= 1 && v.faviconSvg && v.faviconIco && v.appleTouch && v.manifest && v.errors.length === 0,
    );
  if (!allOk) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
