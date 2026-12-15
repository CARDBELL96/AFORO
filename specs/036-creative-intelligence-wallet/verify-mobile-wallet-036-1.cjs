const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium, webkit } = require('playwright');
const jsQR = require(path.resolve(__dirname, '..', '..', 'frontend', 'node_modules', 'jsqr'));

const ROOT = path.resolve(__dirname, '..', '..');
const DIST_DIR = path.join(ROOT, 'frontend', 'dist');
const EVIDENCE_DIR = path.join(__dirname, 'evidencias', 'hotfix-036-1');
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

// Datos sintéticos exigentes: nombres largos, sectores extensos, múltiples boletos y diferentes estados
const SYNTHETIC_ED25519_A = 'AFORO1.eyJ0aWQiOiJ0ay0wMzYxLTAxIiwiZXYiOiJ0aGUtMTk3NSJ9.syntheticEd25519SigAlpha0361';
const SYNTHETIC_ED25519_B = 'AFORO1.eyJ0aWQiOiJ0ay0wMzYxLTAyIiwiZXYiOiJ0aGUtMTk3NSJ9.syntheticEd25519SigBeta0361';
const SYNTHETIC_ED25519_USED = 'AFORO1.eyJ0aWQiOiJ0ay0wMzYxLTAzIiwiZXYiOiJsb3MtbWlybG9zIn0.syntheticEd25519SigUsed0361';

function decodeSvgQrPath(viewBoxSize, pathD) {
  const size = Number(viewBoxSize);
  const grid = new Uint8Array(size * size);
  for (const m of pathD.matchAll(/M(\d+),(\d+)h1v1h-1z/g)) {
    const x = Number(m[1]);
    const y = Number(m[2]);
    assert.ok(x >= 4 && y >= 4 && x < size - 4 && y < size - 4, `Quiet zone violada en (${x},${y})`);
    grid[y * size + x] = 1;
  }
  const scale = 8;
  const w = size * scale;
  const rgba = new Uint8ClampedArray(w * w * 4);
  for (let y = 0; y < w; y++) {
    for (let x = 0; x < w; x++) {
      const dark = grid[Math.floor(y / scale) * size + Math.floor(x / scale)] === 1;
      const c = dark ? 0 : 255;
      const i = (y * w + x) * 4;
      rgba[i] = c;
      rgba[i + 1] = c;
      rgba[i + 2] = c;
      rgba[i + 3] = 255;
    }
  }
  return jsQR(rgba, w, w)?.data ?? null;
}

const RESOLUTIONS = [
  { width: 320, height: 640, mobile: true },
  { width: 360, height: 800, mobile: true },
  { width: 375, height: 812, mobile: true },
  { width: 390, height: 844, mobile: true },
  { width: 412, height: 915, mobile: true },
  { width: 430, height: 932, mobile: true },
  { width: 768, height: 1024, mobile: true },
  { width: 1440, height: 900, mobile: false },
];

async function auditContainers(page, viewportWidth) {
  return page.evaluate((vw) => {
    const pick = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return {
        display: s.display,
        width: Math.round(r.width),
        height: Math.round(r.height),
        left: Math.round(r.left),
        right: Math.round(r.right),
        scrollWidth: el.scrollWidth,
        clientWidth: el.clientWidth,
        overflowX: el.scrollWidth > el.clientWidth + 2,
        clippedRight: r.width > 0 && r.right > vw + 2,
        clippedLeft: r.width > 0 && r.left < -2,
      };
    };
    const buttonsOut = [];
    for (const btn of document.querySelectorAll('dialog.wallet-dialog[open] button, dialog.wallet-dialog[open] a')) {
      const r = btn.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > vw + 2 || r.left < -2) {
        buttonsOut.push({ text: (btn.textContent || '').trim().slice(0, 40), left: Math.round(r.left), right: Math.round(r.right) });
      }
    }
    return {
      dialog: pick('dialog.wallet-dialog[open]'),
      wallet: pick('.w14-wallet'),
      layout: pick('.w14-wallet__layout'),
      sidebar: pick('.w14-wallet__sidebar'),
      detail: pick('.w14-wallet__detail'),
      pass: pick('.w36-pass'),
      qrPlate: pick('.w36-pass__qr-plate'),
      qrSvg: pick('.w36-pass__qr-plate .ticket-qr'),
      buttonsOut,
    };
  }, viewportWidth);
}

async function seedSyntheticTickets(page) {
  await page.evaluate(
    ([tokA, tokB, tokUsed]) => {
      const futureIso = '2027-01-10T01:00:00.000Z';
      const tickets = [
        {
          ticketId: 'AFR-2027-LONG-0001',
          eventId: 'ev-the-1975',
          eventSlug: 'the-1975-aforo-sessions',
          eventTitle: 'Festival Internacional de Música Alternativa y Sinfónica Contemporánea en Vivo',
          artist: 'The 1975 · AFORO Sessions',
          city: 'Lima Metropolitana',
          venue: 'Anfiteatro Parque de la Exposición — Pabellón Principal',
          dateFormatted: '09 ENE 2027 · 8:00 p. m.',
          startsAt: futureIso,
          zoneName: 'Tribuna Panorámica Preferencial Numerada',
          holderName: 'Valeria Alessandra Quispe Huamancaja',
          pricePaid: 245,
          status: 'EMITIDA_DEMO',
          createdAt: new Date().toISOString(),
          orderId: 'ORD-0361-MULTI',
          demoToken: tokA,
        },
        {
          ticketId: 'AFR-2027-LONG-0002',
          eventId: 'ev-the-1975',
          eventSlug: 'the-1975-aforo-sessions',
          eventTitle: 'Festival Internacional de Música Alternativa y Sinfónica Contemporánea en Vivo',
          artist: 'The 1975 · AFORO Sessions',
          city: 'Lima Metropolitana',
          venue: 'Anfiteatro Parque de la Exposición — Pabellón Principal',
          dateFormatted: '09 ENE 2027 · 8:00 p. m.',
          startsAt: futureIso,
          zoneName: 'Campo VIP Experiencia Acústica Frontal',
          holderName: 'Sebastián Ignacio Mendoza Salazar',
          pricePaid: 320,
          status: 'EMITIDA_DEMO',
          createdAt: new Date().toISOString(),
          orderId: 'ORD-0361-MULTI',
          demoToken: tokB,
        },
        {
          ticketId: 'AFR-2026-USED-0003',
          eventId: 'ev-los-mirlos',
          eventSlug: 'los-mirlos-psicodelia-amazonica',
          eventTitle: 'Los Mirlos · Psicodelia Amazónica',
          artist: 'Los Mirlos',
          city: 'Ayacucho',
          venue: 'Explanada Cultural Huamanga',
          dateFormatted: '14 NOV 2026 · 9:00 p. m.',
          startsAt: '2026-11-15T02:00:00.000Z',
          zoneName: 'General Explanada',
          holderName: 'Valeria Alessandra Quispe Huamancaja',
          pricePaid: 95,
          status: 'USADA_DEMO',
          createdAt: new Date().toISOString(),
          orderId: 'ORD-0361-USED',
          demoToken: tokUsed,
        },
      ];
      // Inyectar en las claves de almacenamiento local de tickets DEMO
      for (const key of ['aforo_tickets_v2', 'aforo_demo_tickets_v1', 'aforo_fusion_tickets_v1']) {
        localStorage.setItem(key, JSON.stringify(tickets));
      }
    },
    [SYNTHETIC_ED25519_A, SYNTHETIC_ED25519_B, SYNTHETIC_ED25519_USED],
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
      page.on('pageerror', (e) => pageErrors.push(e.message));

      await page.goto(baseUrl, { waitUntil: 'networkidle' });
      // Realizar compra DEMO rápida para tener 2 entradas reales en Próximas (además de semillas)
      await page.goto(`${baseUrl}/eventos`, { waitUntil: 'networkidle' });
      const evHref = await page.locator('main a[href^="/eventos/"]').first().getAttribute('href');
      await page.goto(`${baseUrl}${evHref}`, { waitUntil: 'networkidle' });
      const addBtn = page.locator('main button:has-text("Agregar"), main button:has-text("Añadir"), main button:has-text("Seleccionar")').first();
      if (await addBtn.isVisible().catch(() => false)) {
        await addBtn.click();
        await page.waitForTimeout(100);
        await addBtn.click().catch(() => {});
      }
      await page.goto(`${baseUrl}/checkout`, { waitUntil: 'networkidle' });
      if (await page.locator('.checkout-submit').isVisible().catch(() => false)) {
        await page.locator('.consent input[type="checkbox"]').check({ force: true });
        await page.locator('.checkout-submit').click();
        await page.waitForTimeout(2400);
      }

      // Abrir Wallet
      await page.goto(baseUrl, { waitUntil: 'networkidle' });
      await page.getByRole('button', { name: /Mis entradas|Wallet/i }).first().click();
      await page.waitForSelector('dialog.wallet-dialog[open]', { timeout: 10000 });
      await page.waitForTimeout(300);

      // Si Próximas estuviera vacío, abrir Historial
      const hasItems = (await page.locator('.w14-wallet__item').count()) > 0;
      if (!hasItems) {
        await page.locator('dialog.wallet-dialog button:has-text("Historial")').first().click();
        await page.waitForTimeout(250);
      }

      const listAudit = await auditContainers(page, vp.width);

      // En móviles: lista visible ocupando el ancho real, detalle oculto
      if (vp.mobile) {
        assert.equal(listAudit.detail.display, 'none', `${engineName}@${vp.width}: detail debe estar oculto en vista list`);
        assert.ok(listAudit.sidebar.width >= vp.width - 48, `${engineName}@${vp.width}: sidebar comprimido (${listAudit.sidebar.width}px)`);
        assert.equal(listAudit.dialog.overflowX, false, `${engineName}@${vp.width}: overflowX en dialog (list)`);
        assert.equal(listAudit.buttonsOut.length, 0, `${engineName}@${vp.width}: botones fuera del viewport en list: ${JSON.stringify(listAudit.buttonsOut)}`);
      } else {
        // Escritorio: ambas columnas visibles
        assert.notEqual(listAudit.sidebar.display, 'none', `${engineName}@${vp.width}: sidebar debe verse en escritorio`);
        assert.notEqual(listAudit.detail.display, 'none', `${engineName}@${vp.width}: detail debe verse en escritorio`);
      }

      if (engineName === 'chromium' && (vp.width === 320 || vp.width === 390 || vp.width === 768 || vp.width === 1440)) {
        await page.screenshot({ path: path.join(EVIDENCE_DIR, `after-list-${vp.width}.png`), fullPage: false });
      }

      // Seleccionar un boleto para abrir la vista individual
      await page.locator('.w14-wallet__item').first().click();
      await page.waitForSelector('.w36-pass', { timeout: 8000 });
      await page.waitForTimeout(250);

      const detailAudit = await auditContainers(page, vp.width);

      if (vp.mobile) {
        assert.equal(detailAudit.sidebar.display, 'none', `${engineName}@${vp.width}: sidebar debe estar oculto en vista detail`);
        assert.ok(detailAudit.pass.width >= Math.min(vp.width - 48, 520), `${engineName}@${vp.width}: boleto comprimido (${detailAudit.pass.width}px)`);
        assert.equal(detailAudit.pass.clippedRight, false, `${engineName}@${vp.width}: boleto recortado a la derecha`);
        assert.equal(detailAudit.qrSvg.clippedRight, false, `${engineName}@${vp.width}: QR recortado`);
        assert.ok(detailAudit.qrSvg.width >= 150, `${engineName}@${vp.width}: QR demasiado pequeño (${detailAudit.qrSvg.width}px)`);
        assert.equal(detailAudit.buttonsOut.length, 0, `${engineName}@${vp.width}: botones fuera del viewport en detail: ${JSON.stringify(detailAudit.buttonsOut)}`);
      }

      // Decodificar el QR mostrado en pantalla usando jsQR
      const screenQr = await page.evaluate(() => {
        const svg = document.querySelector('.w36-pass__qr-plate .ticket-qr');
        const pathEl = svg?.querySelector('path');
        const vb = svg?.getAttribute('viewBox') || '';
        const size = Number(vb.split(' ')[2] || 0);
        return { size, pathD: pathEl?.getAttribute('d') || '' };
      });
      const decodedScreen = decodeSvgQrPath(screenQr.size, screenQr.pathD);
      assert.ok(decodedScreen && decodedScreen.length > 8, `${engineName}@${vp.width}: QR en pantalla no decodificó`);

      if (engineName === 'chromium' && (vp.width === 320 || vp.width === 390 || vp.width === 768 || vp.width === 1440)) {
        await page.screenshot({ path: path.join(EVIDENCE_DIR, `after-detail-${vp.width}.png`), fullPage: false });
      }

      // Probar navegación entre múltiples entradas si hay carrusel
      let carouselSwitched = false;
      const nextBtn = page.getByRole('button', { name: 'Entrada siguiente' });
      if (await nextBtn.isVisible().catch(() => false)) {
        const id1 = await page.locator('.w36-pass__validation-id').textContent();
        await nextBtn.click();
        await page.waitForTimeout(200);
        const id2 = await page.locator('.w36-pass__validation-id').textContent();
        carouselSwitched = Boolean(id1 && id2 && id1 !== id2);
      }

      // Probar vista ampliada del QR + volver
      await page.locator('.w36-action-qr').click();
      await page.waitForSelector('.w36-qr-focus', { timeout: 5000 });
      if (engineName === 'chromium' && vp.width === 390) {
        await page.screenshot({ path: path.join(EVIDENCE_DIR, `after-qr-focus-390.png`), fullPage: false });
      }
      if (vp.mobile) {
        await page.locator('.w36-mobile-back').click();
        await page.waitForSelector('.w36-pass', { timeout: 5000 });
        // Volver a la lista con el botón sticky "← Mis entradas"
        await page.locator('.w36-mobile-back').click();
        await page.waitForSelector('.w14-wallet[data-view="list"]', { timeout: 5000 });
      }

      // En 390 Chromium verificar también descarga SVG + decodificación jsQR
      let downloadDecodedMatch = null;
      if (engineName === 'chromium' && vp.width === 390) {
        await page.locator('.w14-wallet__item').first().click();
        await page.waitForSelector('.w36-pass', { timeout: 5000 });
        const [dl] = await Promise.all([
          page.waitForEvent('download', { timeout: 10000 }),
          page.locator('.w36-action-download').click(),
        ]);
        const dlPath = await dl.path();
        const svgContent = fs.readFileSync(dlPath, 'utf8');
        const m = svgContent.match(/viewBox="0 0 (\d+) \1"[^>]*shape-rendering="crispEdges"[^>]*>\s*<rect width="\1" height="\1" fill="#ffffff"\/>\s*<path d="([^"]+)" fill="#000000"\/>/);
        assert.ok(m, 'El SVG descargado debe conservar el bloque QR puro');
        const decodedDl = decodeSvgQrPath(m[1], m[2]);
        downloadDecodedMatch = Boolean(decodedDl && decodedDl.length > 8);
      }

      results[`${vp.width}x${vp.height}`] = {
        mobile: vp.mobile,
        list: {
          sidebarWidth: listAudit.sidebar?.width,
          detailDisplay: listAudit.detail?.display,
          overflowX: listAudit.dialog?.overflowX,
          buttonsOut: listAudit.buttonsOut.length,
        },
        detail: {
          sidebarDisplay: detailAudit.sidebar?.display,
          passWidth: detailAudit.pass?.width,
          qrWidth: detailAudit.qrSvg?.width,
          qrClipped: detailAudit.qrSvg?.clippedRight,
          overflowX: detailAudit.dialog?.overflowX,
          buttonsOut: detailAudit.buttonsOut.length,
        },
        screenQrDecoded: Boolean(decodedScreen),
        carouselSwitched,
        ...(downloadDecodedMatch !== null ? { downloadDecodedMatch } : {}),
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
    // WebKit con emulación móvil en 320, 390, 430, 768 y escritorio 1440
    report.webkit = await runEngine('webkit', webkit, srv.url, [
      { width: 320, height: 640, mobile: true },
      { width: 390, height: 844, mobile: true },
      { width: 430, height: 932, mobile: true },
      { width: 768, height: 1024, mobile: true },
      { width: 1440, height: 900, mobile: false },
    ]);
    fs.writeFileSync(path.join(EVIDENCE_DIR, 'after-matrix-report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    srv.server.close();
  }
})();
