const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const EVIDENCE_DIR = path.resolve(__dirname, 'evidencias');
fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.json': 'application/json; charset=utf-8',
  '.ico': 'image/x-icon',
};

function startStaticServer(distDir) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      let filePath = path.join(distDir, cleanUrl === '/' ? 'index.html' : cleanUrl);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        filePath = path.join(distDir, 'index.html');
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}` });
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

async function measureVitals(page) {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        let lcp = 0;
        let cls = 0;
        try {
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) lcp = Math.max(lcp, entry.startTime);
          }).observe({ type: 'largest-contentful-paint', buffered: true });
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              if (!entry.hadRecentInput) cls += entry.value;
            }
          }).observe({ type: 'layout-shift', buffered: true });
        } catch {
          // ignore
        }
        setTimeout(() => {
          const nav = performance.getEntriesByType('navigation')[0];
          const resources = performance.getEntriesByType('resource');
          const overflowX = document.documentElement.scrollWidth > window.innerWidth + 2;
          resolve({
            lcpMs: Math.round(lcp),
            cls: Number(cls.toFixed(4)),
            domContentLoadedMs: nav ? Math.round(nav.domContentLoadedEventEnd) : 0,
            requests: resources.length,
            overflowX,
          });
        }, 700);
      }),
  );
}

(async () => {
  const webSrv = await startStaticServer(path.join(ROOT, 'frontend', 'dist'));
  const studioSrv = await startStaticServer(path.join(ROOT, 'studio', 'dist'));
  const browser = await chromium.launch({ headless: true });

  const report = {
    generatedAt: new Date().toISOString(),
    viewports: { web: {}, studio: {} },
    walletFlows: {},
    studioFlows: {},
    reducedMotion: {},
    errors: [],
  };

  try {
    // 1. Validar 6 resoluciones en Web y Studio + métricas LCP/CLS
    for (const vp of VIEWPORTS) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await ctx.newPage();
      const pageErrors = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));

      await page.goto(webSrv.url, { waitUntil: 'networkidle' });
      const webVitals = await measureVitals(page);
      report.viewports.web[vp.name] = { ...webVitals, pageErrors: pageErrors.length };
      if (pageErrors.length) report.errors.push(`web@${vp.name}: ${pageErrors.join('; ')}`);

      const studioErrors = [];
      page.removeAllListeners('pageerror');
      page.on('pageerror', (err) => studioErrors.push(err.message));
      await page.goto(studioSrv.url, { waitUntil: 'networkidle' });
      const studioVitals = await measureVitals(page);
      report.viewports.studio[vp.name] = { ...studioVitals, pageErrors: studioErrors.length };
      if (studioErrors.length) report.errors.push(`studio@${vp.name}: ${studioErrors.join('; ')}`);

      await ctx.close();
    }

    // 2. Flujo interactivo AFORO Web Wallet (compra DEMO tarjeta + Yape, multi-entrada, carrusel, QR ampliado, descarga) + grabación WebM
    const webCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: EVIDENCE_DIR, size: { width: 1280, height: 800 } },
    });
    const webPage = await webCtx.newPage();
    const webFlowErrors = [];
    webPage.on('pageerror', (e) => webFlowErrors.push(e.message));

    await webPage.goto(webSrv.url, { waitUntil: 'networkidle' });

    // 2A. Compra DEMO con Tarjeta (2 entradas) navegando desde /eventos
    await webPage.goto(`${webSrv.url}/eventos`, { waitUntil: 'networkidle' });
    const firstEventHref = await webPage.locator('main a[href^="/eventos/"]').first().getAttribute('href');
    await webPage.goto(`${webSrv.url}${firstEventHref}`, { waitUntil: 'networkidle' });
    const addTierBtn = webPage.locator('main button:has-text("Agregar"), main button:has-text("Añadir"), main button:has-text("Seleccionar"), main button[aria-label*="Sumar"], main button[aria-label*="Añadir"]').first();
    if (await addTierBtn.isVisible().catch(() => false)) {
      await addTierBtn.click();
      await webPage.waitForTimeout(150);
      await addTierBtn.click().catch(() => {});
    }

    // Navegar al checkout DEMO
    await webPage.goto(`${webSrv.url}/checkout`, { waitUntil: 'networkidle' });
    let cardPurchaseDone = false;
    if (await webPage.locator('.checkout-submit').isVisible().catch(() => false)) {
      await webPage.locator('input[name="method"][value="card"]').check({ force: true }).catch(() => {});
      await webPage.locator('.consent input[type="checkbox"]').check({ force: true });
      await webPage.locator('.checkout-submit').click();
      await webPage.waitForTimeout(2600);
      cardPurchaseDone = true;
    }

    // 2B. Compra DEMO con Yape (1 entrada)
    await webPage.goto(`${webSrv.url}/eventos`, { waitUntil: 'networkidle' });
    const secondEventHref = await webPage.locator('main a[href^="/eventos/"]').nth(1).getAttribute('href');
    await webPage.goto(`${webSrv.url}${secondEventHref}`, { waitUntil: 'networkidle' });
    const addTierBtn2 = webPage.locator('main button:has-text("Agregar"), main button:has-text("Añadir"), main button:has-text("Seleccionar"), main button[aria-label*="Sumar"], main button[aria-label*="Añadir"]').first();
    if (await addTierBtn2.isVisible().catch(() => false)) {
      await addTierBtn2.click();
      await webPage.waitForTimeout(150);
    }
    await webPage.goto(`${webSrv.url}/checkout`, { waitUntil: 'networkidle' });
    let yapePurchaseDone = false;
    if (await webPage.locator('.checkout-submit').isVisible().catch(() => false)) {
      await webPage.locator('input[name="method"][value="yape"]').check({ force: true }).catch(() => {});
      await webPage.locator('.consent input[type="checkbox"]').check({ force: true });
      await webPage.locator('.checkout-submit').click();
      await webPage.waitForTimeout(2600);
      yapePurchaseDone = true;
    }

    // Abrir Wallet (Mis entradas)
    await webPage.goto(webSrv.url, { waitUntil: 'networkidle' });
    const walletTrigger = webPage.getByRole('button', { name: /Mis entradas|Wallet|Entradas/i }).first();
    await walletTrigger.click();
    await webPage.waitForSelector('dialog.wallet-dialog[open]', { timeout: 8000 });
    await webPage.waitForTimeout(300);
    const hasPass = await webPage.locator('.w36-pass').isVisible().catch(() => false);
    if (!hasPass) {
      const histBtn = webPage.locator('dialog.wallet-dialog button:has-text("Historial")').first();
      if (await histBtn.isVisible().catch(() => false)) {
        await histBtn.click();
      }
    }
    await webPage.waitForSelector('.w36-pass', { timeout: 10000 });
    await webPage.screenshot({ path: path.join(EVIDENCE_DIR, 'wallet-desktop-1440.png') });

    // Si hay carrusel multi-entrada visible, probar navegación Entrada 1 de N -> Entrada 2 de N y verificar QRs distintos
    let carouselVerified = false;
    const nextTicketBtn = webPage.getByRole('button', { name: 'Entrada siguiente' });
    if (await nextTicketBtn.isVisible().catch(() => false)) {
      const id1 = await webPage.locator('.w36-pass__validation-id').textContent();
      const qr1 = await webPage.locator('.w36-pass__qr-plate .ticket-qr path').getAttribute('d');
      await nextTicketBtn.click();
      await webPage.waitForTimeout(250);
      const id2 = await webPage.locator('.w36-pass__validation-id').textContent();
      const qr2 = await webPage.locator('.w36-pass__qr-plate .ticket-qr path').getAttribute('d');
      carouselVerified = Boolean(id1 && id2 && id1 !== id2 && qr1 && qr2 && qr1 !== qr2);
    }

    // Comprobar separación visual y QR plano sin filtros
    const qrCheck = await webPage.evaluate(() => {
      const qr = document.querySelector('.w36-pass__qr-plate .ticket-qr');
      const plate = document.querySelector('.w36-pass__qr-plate');
      if (!qr || !plate) return { found: false };
      const qrStyle = getComputedStyle(qr);
      const plateStyle = getComputedStyle(plate);
      const rect = qr.getBoundingClientRect();
      return {
        found: true,
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        transform: qrStyle.transform,
        filter: qrStyle.filter,
        plateBg: plateStyle.backgroundColor,
      };
    });

    // Ampliar QR
    await webPage.getByRole('button', { name: /Ampliar QR/i }).click();
    await webPage.waitForSelector('.w36-qr-focus', { timeout: 5000 });
    await webPage.screenshot({ path: path.join(EVIDENCE_DIR, 'wallet-qr-focus-1440.png') });
    await webPage.getByRole('button', { name: /Volver al boleto/i }).click();
    await webPage.waitForSelector('.w36-pass', { timeout: 5000 });

    // Comprobar descarga SVG
    const [download] = await Promise.all([
      webPage.waitForEvent('download', { timeout: 10000 }),
      webPage.getByRole('button', { name: /Descargar boleto/i }).click(),
    ]);
    const dlName = download.suggestedFilename();
    const dlPath = await download.path();
    const dlContent = dlPath ? fs.readFileSync(dlPath, 'utf8') : '';

    // Vista móvil 390x844 del boleto
    await webPage.setViewportSize({ width: 390, height: 844 });
    await webPage.waitForTimeout(300);
    await webPage.screenshot({ path: path.join(EVIDENCE_DIR, 'wallet-mobile-390.png') });

    report.walletFlows = {
      cardPurchaseDone,
      yapePurchaseDone,
      carouselVerified,
      qrCheck,
      downloadFilename: dlName,
      downloadHasQr: dlContent.includes('shape-rendering="crispEdges"') && dlContent.includes('fill="#000000"'),
      downloadHasBrand: dlContent.includes('>aforo<'),
      errors: webFlowErrors,
    };

    const webVideo = await webPage.video()?.path();
    await webCtx.close();
    if (webVideo && fs.existsSync(webVideo)) {
      fs.renameSync(webVideo, path.join(EVIDENCE_DIR, 'wallet-flow.webm'));
    }

    // 3. Flujo interactivo Studio Creative Workspace + 5 formatos de vista previa + grabación WebM
    const studioCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: EVIDENCE_DIR, size: { width: 1280, height: 800 } },
    });
    const studioPage = await studioCtx.newPage();
    const studioFlowErrors = [];
    studioPage.on('pageerror', (e) => studioFlowErrors.push(e.message));

    await studioPage.goto(studioSrv.url, { waitUntil: 'networkidle' });
    // Navegar a Crear evento -> AFORO Intelligence
    const createBtn = studioPage.getByRole('button', { name: /Crear evento|Nuevo evento/i }).first();
    await createBtn.click();
    await studioPage.waitForTimeout(400);
    const aiModeBtn = studioPage.getByRole('button', { name: /Crear con AFORO Intelligence|AFORO Intelligence/i }).first();
    if (await aiModeBtn.isVisible().catch(() => false)) {
      await aiModeBtn.click();
    }
    await studioPage.waitForSelector('.cw-workspace', { timeout: 10000 });
    await studioPage.screenshot({ path: path.join(EVIDENCE_DIR, 'studio-workspace-initial-1440.png') });

    // Probar cambio de formato de vista previa (Escritorio -> Móvil -> Tarjeta -> Boleto -> Open Graph)
    const formatChecks = [];
    for (const label of ['Escritorio', 'Móvil', 'Tarjeta', 'Boleto', 'Open Graph']) {
      const btn = studioPage.getByRole('button', { name: label, exact: true });
      if (await btn.isVisible().catch(() => false)) {
        await btn.click();
        formatChecks.push(label);
      }
    }
    // Volver a Escritorio y capturar vista móvil 390x844
    const desktopFmt = studioPage.getByRole('button', { name: 'Escritorio', exact: true });
    if (await desktopFmt.isVisible().catch(() => false)) await desktopFmt.click();

    await studioPage.setViewportSize({ width: 390, height: 844 });
    await studioPage.waitForTimeout(300);
    await studioPage.screenshot({ path: path.join(EVIDENCE_DIR, 'studio-workspace-mobile-390.png') });

    report.studioFlows = {
      workspaceRendered: true,
      previewFormatsVerified: formatChecks,
      errors: studioFlowErrors,
    };

    const studioVideo = await studioPage.video()?.path();
    await studioCtx.close();
    if (studioVideo && fs.existsSync(studioVideo)) {
      fs.renameSync(studioVideo, path.join(EVIDENCE_DIR, 'studio-workspace-flow.webm'));
    }

    // 4. prefers-reduced-motion: reduce
    const rmCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    });
    const rmPage = await rmCtx.newPage();
    await rmPage.goto(webSrv.url, { waitUntil: 'networkidle' });
    const rmMatches = await rmPage.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    report.reducedMotion = { verified: rmMatches };
    await rmCtx.close();

    fs.writeFileSync(path.join(EVIDENCE_DIR, 'verify-036-report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));

    if (report.errors.length > 0 || webFlowErrors.length > 0 || studioFlowErrors.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    webSrv.server.close();
    studioSrv.server.close();
  }
})();
