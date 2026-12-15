const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');

const ROOT = path.resolve(__dirname, '..', '..');
const DIST_DIR = path.join(ROOT, 'frontend', 'dist');
const EVIDENCE_DIR = path.join(__dirname, 'evidencias');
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

const RESOLUTIONS = [
  { width: 320, height: 640, mobile: true },
  { width: 360, height: 800, mobile: true },
  { width: 375, height: 812, mobile: true },
  { width: 390, height: 844, mobile: true },
  { width: 430, height: 932, mobile: true },
  { width: 768, height: 1024, mobile: true },
  { width: 1440, height: 900, mobile: false },
  { width: 1920, height: 1080, mobile: false },
];

async function measureInitialVitals(page) {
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
        } catch {}
        setTimeout(() => {
          const resources = performance.getEntriesByType('resource');
          resolve({
            lcpMs: Math.round(lcp),
            cls: Number(cls.toFixed(4)),
            requests: resources.length,
            inlineDiscoverPresent: Boolean(document.querySelector('.discover-shell')),
          });
        }, 600);
      }),
  );
}

async function auditWidgetContainers(page, vw, vh) {
  return page.evaluate(
    ([width, height]) => {
      const pick = (sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          width: Math.round(r.width),
          height: Math.round(r.height),
          left: Math.round(r.left),
          right: Math.round(r.right),
          top: Math.round(r.top),
          bottom: Math.round(r.bottom),
          overflowX: el.scrollWidth > el.clientWidth + 2,
          clipped: r.right > width + 2 || r.left < -2 || r.bottom > height + 2,
        };
      };
      const outButtons = [];
      for (const el of document.querySelectorAll('.fd-window button, .fd-window a, .fd-window textarea, .fd-window select')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.right > width + 2 || r.left < -2) {
          outButtons.push({ text: (el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 30), right: Math.round(r.right) });
        }
      }
      return {
        window: pick('.fd-window'),
        head: pick('.fd-head'),
        thread: pick('.fd-thread'),
        composer: pick('.fd-composer'),
        input: pick('.fd-composer__input'),
        send: pick('.fd-composer__send'),
        outButtons,
      };
    },
    [vw, vh],
  );
}

async function runEngine(engineName, browserType, baseUrl, resolutions) {
  const browser = await browserType.launch({ headless: true });
  const results = {};
  try {
    for (const vp of resolutions) {
      const ctx = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: vp.mobile && engineName === 'chromium',
        hasTouch: vp.mobile,
      });
      const page = await ctx.newPage();
      const pageErrors = [];
      const loadedWidgetChunks = [];
      page.on('pageerror', (e) => pageErrors.push(e.message));
      page.on('request', (req) => {
        if (req.url().includes('FloatingDiscoverWidget')) loadedWidgetChunks.push(req.url());
      });

      await page.goto(baseUrl, { waitUntil: 'networkidle' });
      const vitals = await measureInitialVitals(page);

      // 1. Verificar ausencia de bloque inline y carga diferida estricta (0 chunks del chat antes de abrir)
      assert.equal(vitals.inlineDiscoverPresent, false, `${engineName}@${vp.width}: bloque inline .discover-shell no debe existir`);
      assert.equal(loadedWidgetChunks.length, 0, `${engineName}@${vp.width}: FloatingDiscoverWidget se cargó antes de abrir`);

      // 2. Verificar launcher dentro del viewport y estado cerrado por defecto
      const launcherBox = await page.locator('.fd-launcher').boundingBox();
      assert.ok(launcherBox, `${engineName}@${vp.width}: launcher no visible`);
      assert.ok(launcherBox.x >= 0 && launcherBox.x + launcherBox.width <= vp.width + 2, `${engineName}@${vp.width}: launcher fuera de X`);
      assert.ok(launcherBox.y + launcherBox.height <= vp.height + 2, `${engineName}@${vp.width}: launcher fuera de Y`);
      assert.equal(await page.locator('.fd-window').count(), 0, `${engineName}@${vp.width}: no debe auto-abrirse`);

      if (engineName === 'chromium' && (vp.width === 390 || vp.width === 1440)) {
        await page.screenshot({ path: path.join(EVIDENCE_DIR, `home-launcher-${vp.width}.png`) });
      }

      // 3. Abrir asistente -> verificar carga bajo demanda y dimensiones internas
      await page.locator('.fd-launcher').click();
      await page.waitForSelector('.fd-window', { timeout: 10000 });
      await page.waitForTimeout(250);
      assert.ok(loadedWidgetChunks.length >= 1, `${engineName}@${vp.width}: chunk lazy no se cargó al abrir`);

      // Abrir filtros visuales y auditar contenedores
      await page.locator('.fd-filter-toggle').click();
      await page.waitForSelector('.fd-filters-grid', { timeout: 5000 });
      const openAudit = await auditWidgetContainers(page, vp.width, vp.height);
      assert.equal(openAudit.window.clipped, false, `${engineName}@${vp.width}: ventana recortada`);
      assert.equal(openAudit.window.overflowX, false, `${engineName}@${vp.width}: overflowX en ventana`);
      assert.equal(openAudit.composer.clipped, false, `${engineName}@${vp.width}: compositor recortado`);
      assert.equal(openAudit.outButtons.length, 0, `${engineName}@${vp.width}: controles fuera del viewport: ${JSON.stringify(openAudit.outButtons)}`);

      if (vp.mobile) {
        assert.ok(openAudit.window.width >= vp.width - 2, `${engineName}@${vp.width}: panel móvil debe ser pantalla completa`);
      } else {
        assert.ok(openAudit.window.width >= 380 && openAudit.window.width <= 425, `${engineName}@${vp.width}: ancho escritorio debe ser ~400px (fue ${openAudit.window.width})`);
      }

      // Probar consulta real en modo fallback/local (comparar eventos) y verificar respuesta + tarjetas
      await page.locator('.fd-filter-toggle').click(); // plegar filtros
      await page.getByRole('button', { name: 'Comparar eventos' }).click();
      await page.waitForSelector('.fd-msg--assistant', { timeout: 10000 });
      await page.waitForTimeout(250);
      const afterReplyAudit = await auditWidgetContainers(page, vp.width, vp.height);
      assert.equal(afterReplyAudit.thread.overflowX, false, `${engineName}@${vp.width}: overflowX en hilo con resultados`);
      assert.equal(afterReplyAudit.outButtons.length, 0, `${engineName}@${vp.width}: botones fuera tras resultados`);

      if (engineName === 'chromium' && (vp.width === 320 || vp.width === 390 || vp.width === 1440)) {
        await page.screenshot({ path: path.join(EVIDENCE_DIR, `discover-open-${vp.width}.png`) });
      }

      // Probar estado expandido en escritorio
      let expandedWidth = null;
      if (!vp.mobile) {
        await page.getByRole('button', { name: 'Expandir ventana' }).click();
        await page.waitForTimeout(260);
        const expBox = await page.locator('.fd-window').boundingBox();
        expandedWidth = Math.round(expBox.width);
        assert.ok(expandedWidth >= 680, `${engineName}@${vp.width}: ventana expandida demasiado angosta (${expandedWidth}px)`);
        if (engineName === 'chromium' && vp.width === 1440) {
          await page.screenshot({ path: path.join(EVIDENCE_DIR, `discover-expanded-1440.png`) });
        }
      }

      // Minimizar, navegar a /eventos y comprobar que el hilo se conserva al reabrir
      await page.getByRole('button', { name: 'Minimizar asistente' }).click();
      await page.waitForSelector('.fd-launcher--minimized', { timeout: 5000 });

      const navEvents = page.locator('a[href="/eventos"]:visible').first();
      await navEvents.click();
      await page.waitForLoadState('networkidle');
      const inlineEvents = await page.locator('.discover-shell').count();
      assert.equal(inlineEvents, 0, `${engineName}@${vp.width}: bloque inline no debe existir en /eventos`);

      await page.locator('.fd-launcher--minimized').click();
      await page.waitForSelector('.fd-msg--assistant', { timeout: 5000 });
      const preservedTurns = await page.locator('.fd-turn').count();
      assert.ok(preservedTurns >= 1, `${engineName}@${vp.width}: historial no se conservó al navegar a /eventos`);

      // Convivencia con Wallet: abrir Mis entradas debe suprimir FloatingDiscover
      await page.getByRole('button', { name: 'Minimizar asistente' }).click();
      await page.getByRole('button', { name: /Mis entradas|Wallet/i }).first().click();
      await page.waitForSelector('dialog.wallet-dialog[open]', { timeout: 8000 });
      const suppressedOnWallet = await page.locator('.fd-root').getAttribute('data-fd-suppressed');
      assert.equal(suppressedOnWallet, 'true', `${engineName}@${vp.width}: FloatingDiscover debe suprimirse cuando Wallet está abierto`);

      results[`${vp.width}x${vp.height}`] = {
        mobile: vp.mobile,
        lcpMs: vitals.lcpMs,
        cls: vitals.cls,
        initialRequests: vitals.requests,
        lazyChunkLoadedOnDemand: true,
        openWidth: openAudit.window.width,
        expandedWidth,
        preservedAfterNavigation: preservedTurns >= 1,
        suppressedOnWallet: suppressedOnWallet === 'true',
        overflowX: false,
        outButtons: 0,
        pageErrors,
      };
      assert.equal(pageErrors.length, 0, `${engineName}@${vp.width}: errores de página: ${pageErrors.join('; ')}`);
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
  return results;
}

(async () => {
  const srv = await startStaticServer(DIST_DIR);
  const report = {
    generatedAt: new Date().toISOString(),
    chromium: {},
    webkit: {},
  };
  try {
    report.chromium = await runEngine('chromium', chromium, srv.url, RESOLUTIONS);
    report.webkit = await runEngine('webkit', webkit, srv.url, [
      { width: 320, height: 640, mobile: true },
      { width: 390, height: 844, mobile: true },
      { width: 430, height: 932, mobile: true },
      { width: 768, height: 1024, mobile: true },
      { width: 1440, height: 900, mobile: false },
    ]);

    // Grabación WebM de interacción completa en escritorio (1440x900)
    const recBrowser = await chromium.launch({ headless: true });
    const recCtx = await recBrowser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: EVIDENCE_DIR, size: { width: 1280, height: 800 } },
    });
    const rp = await recCtx.newPage();
    await rp.goto(srv.url, { waitUntil: 'networkidle' });
    await rp.waitForTimeout(500);
    await rp.locator('.fd-launcher').click();
    await rp.waitForSelector('.fd-window');
    await rp.getByRole('button', { name: 'Comparar eventos' }).click();
    await rp.waitForSelector('.fd-msg--assistant');
    await rp.waitForTimeout(600);
    await rp.getByRole('button', { name: 'Expandir ventana' }).click();
    await rp.waitForTimeout(600);
    await rp.getByRole('button', { name: 'Minimizar asistente' }).click();
    await rp.waitForTimeout(400);
    const vid = await rp.video()?.path();
    await recCtx.close();
    await recBrowser.close();
    if (vid && fs.existsSync(vid)) {
      fs.renameSync(vid, path.join(EVIDENCE_DIR, 'floating-discover-flow.webm'));
    }

    fs.writeFileSync(path.join(EVIDENCE_DIR, 'verify-037-report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    srv.server.close();
  }
})();
