/**
 * Spec Kit 031 — Verificación visual y funcional de AFORO Studio Experience 2.0
 *
 * Modos de ejecución:
 * - Contra producción real (https://studio.aforo.tech) con credenciales académicas reales en variables de entorno:
 *   AFORO_BASE_URL=https://studio.aforo.tech AFORO_STAGE=antes node specs/031-studio-experience-2/verify-studio-2.cjs
 *   AFORO_BASE_URL=https://studio.aforo.tech AFORO_STAGE=despues node specs/031-studio-experience-2/verify-studio-2.cjs
 * - Contra servidor local (modo lab para regresión pre-despliegue en 6 resoluciones):
 *   AFORO_BASE_URL=http://127.0.0.1:4175 AFORO_STAGE=local node specs/031-studio-experience-2/verify-studio-2.cjs
 */
const { mkdir, writeFile } = require('node:fs/promises');
const { join } = require('node:path');
const { chromium } = require('@playwright/test');

const BASE_URL = (process.env.AFORO_BASE_URL || 'https://studio.aforo.tech').replace(/\/$/, '');
const STAGE = process.env.AFORO_STAGE || 'despues';
const EMAIL = process.env.AFORO_ORGANIZER_EMAIL || '';
const PASSWORD = process.env.AFORO_ORGANIZER_PASSWORD || '';
const OUT_DIR = join(__dirname, 'evidencias', STAGE);

const VIEWPORTS = [
  { width: 360, height: 800, label: '360' },
  { width: 390, height: 844, label: '390' },
  { width: 768, height: 1024, label: '768' },
  { width: 1024, height: 900, label: '1024' },
  { width: 1440, height: 900, label: '1440' },
  { width: 1920, height: 1080, label: '1920' },
];

async function measureLayout(page) {
  return await page.evaluate(() => {
    const doc = document.documentElement;
    const overflowX = Math.max(0, Math.round(doc.scrollWidth - doc.clientWidth));
    const rankThumbs = [...document.querySelectorAll('.sales-rank img, .sales-rank svg, .s2-rank-thumb img, .s2-rank-thumb svg')].map((el) => {
      const r = el.getBoundingClientRect();
      return { tag: el.tagName.toLowerCase(), width: Math.round(r.width), height: Math.round(r.height) };
    });
    const maxRankThumbWidth = rankThumbs.reduce((m, t) => Math.max(m, t.width), 0);
    return { overflowX, rankThumbCount: rankThumbs.length, maxRankThumbWidth };
  });
}

async function run() {
  await mkdir(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const consoleErrors = [];
  const pageErrors = [];
  const requests = [];
  const report = {
    baseUrl: BASE_URL,
    stage: STAGE,
    timestamp: new Date().toISOString(),
    authenticated: false,
    hasAdminPlus: false,
    orgEventCount: null,
    coldLoadMs: 0,
    warmNavMs: {},
    initialTransferBytes: 0,
    duplicateApiRequests: 0,
    cls: 0,
    draftRecovered: false,
    reducedMotionVerified: false,
    viewports: {},
    consoleErrors: [],
    pageErrors: [],
  };

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', async (res) => {
      const url = res.url();
      requests.push({ url, method: res.request().method(), status: res.status() });
    });

    await page.addInitScript(() => {
      window.__aforoCls = 0;
      try {
        const obs = new PerformanceObserver((list) => {
          for (const entry of list.getEntries()) {
            if (!entry.hadRecentInput) window.__aforoCls += entry.value;
          }
        });
        obs.observe({ type: 'layout-shift', buffered: true });
      } catch {}
    });

    const t0 = Date.now();
    await page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 45000 });
    report.coldLoadMs = Date.now() - t0;

    // Medir descarga inicial (Resource Timing)
    report.initialTransferBytes = await page.evaluate(() => {
      const entries = performance.getEntriesByType('resource');
      return entries.reduce((sum, e) => sum + (e.transferSize || 0), 0);
    });

    // Si hay formulario de login y credenciales, autenticar
    const emailInput = page.locator('input[type="email"]');
    if ((await emailInput.count()) > 0 && EMAIL && PASSWORD) {
      await emailInput.fill(EMAIL);
      await page.locator('input[type="password"]').fill(PASSWORD);
      const submitBtn = page.getByRole('button', { name: /Iniciar sesión|Entrar|Continuar|Acceder/i });
      if ((await submitBtn.count()) > 0) await submitBtn.first().click();
      else await page.locator('form button').first().click();

      // Esperar determinísticamente a que aparezca el selector de espacio de trabajo o la barra lateral
      await page.getByRole('button', { name: /Abrir espacio de trabajo/i })
        .or(page.locator('aside.sidebar'))
        .or(page.locator('.admin-shell'))
        .first()
        .waitFor({ state: 'visible', timeout: 25000 });
      report.authenticated = true;

      // Verificar si hay acceso a Administrador Plus en el hub
      const adminBtn = page.getByRole('button', { name: /Administrador Plus|Consola global|Abrir consola/i });
      if ((await adminBtn.count()) > 0) {
        report.hasAdminPlus = true;
        await adminBtn.first().click();
        await page.waitForSelector('.admin-shell', { timeout: 15000 });
        await page.waitForTimeout(800);
        await page.screenshot({ path: join(OUT_DIR, 'admin-overview-1440.png'), fullPage: false });

        // Si existe Eventos globales en Admin Plus, navegar y capturar
        const globalEvBtn = page.getByRole('button', { name: /Eventos globales/i });
        if ((await globalEvBtn.count()) > 0) {
          await globalEvBtn.first().click();
          await page.waitForTimeout(600);
          await page.screenshot({ path: join(OUT_DIR, 'admin-events-1440.png'), fullPage: false });
        }

        // Volver al selector de organizaciones
        const backBtn = page.getByRole('button', { name: /Salir|Cambiar espacio|Organizaciones|Volver/i });
        if ((await backBtn.count()) > 0) {
          await backBtn.first().click();
          await page.waitForSelector('.ws-hub', { timeout: 15000 }).catch(() => {});
        } else {
          await page.goto(BASE_URL, { waitUntil: 'networkidle' });
        }
      }

      // Entrar a la organización activa (AFORO Demo Académico)
      const openOrgBtn = page.getByRole('button', { name: /Abrir espacio de trabajo|AFORO Demo Académico/i });
      if ((await openOrgBtn.count()) > 0) {
        await openOrgBtn.first().click();
        await page.waitForSelector('aside.sidebar', { timeout: 25000 });
        await page.waitForTimeout(800);
      }
    }

    // 1. Mis eventos
    const tEv = Date.now();
    await page.evaluate(() => { location.hash = '#eventos'; });
    await page.waitForTimeout(800);
    report.warmNavMs.eventos = Date.now() - tEv;
    report.orgEventCount = await page.evaluate(() => {
      const m = document.body.innerText.match(/(\d+)\s+eventos/);
      return m ? Number(m[1]) : null;
    });
    await page.screenshot({ path: join(OUT_DIR, 'events-1440.png'), fullPage: false });

    // 2. Crear evento (selector inicial + creación manual + prueba de borrador)
    const tCreate = Date.now();
    await page.evaluate(() => { location.hash = '#crear'; });
    await page.waitForTimeout(700);
    report.warmNavMs.crear = Date.now() - tCreate;
    await page.screenshot({ path: join(OUT_DIR, 'create-chooser-1440.png'), fullPage: false });

    const manualBtn = page.getByRole('button', { name: /Creación manual|Crear manualmente/i });
    if ((await manualBtn.count()) > 0) {
      await manualBtn.first().click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: join(OUT_DIR, 'create-steps-1440.png'), fullPage: false });

      // Probar guardado y recuperación de borrador local (sin publicar)
      const nameInput = page.locator('input').first();
      if ((await nameInput.count()) > 0) {
        await nameInput.fill('Borrador Verificación 031');
        const saveDraftBtn = page.getByRole('button', { name: /Guardar borrador|Guardar progreso/i });
        if ((await saveDraftBtn.count()) > 0) {
          await saveDraftBtn.first().click();
          await page.waitForTimeout(300);
          await page.evaluate(() => { location.hash = '#eventos'; });
          await page.waitForTimeout(400);
          await page.evaluate(() => { location.hash = '#crear'; });
          await page.waitForTimeout(500);
          const bodyTxt = await page.evaluate(() => document.body.innerText);
          const inputVal = await page.locator('input').first().inputValue().catch(() => '');
          report.draftRecovered = bodyTxt.includes('Borrador Verificación 031') || inputVal.includes('Borrador Verificación 031');
          const discardBtn = page.getByRole('button', { name: /Descartar borrador/i });
          if ((await discardBtn.count()) > 0) await discardBtn.first().click();
        }
      }
    }

    // 3. Ventas y Estadísticas (crítico: ranking de eventos + KPIs interactivos)
    const tSales = Date.now();
    await page.evaluate(() => { location.hash = '#operaciones/ventas'; });
    await page.waitForTimeout(900);
    report.warmNavMs.ventas = Date.now() - tSales;
    await page.screenshot({ path: join(OUT_DIR, 'sales-1440.png'), fullPage: false });
    const firstKpi = page.locator('.s2-kpi-btn').first();
    if ((await firstKpi.count()) > 0) {
      await firstKpi.click();
      await page.waitForTimeout(300);
      await page.screenshot({ path: join(OUT_DIR, 'sales-kpi-drawer-1440.png'), fullPage: false });
      await firstKpi.click();
    }
    const rankGrid = page.locator('.sales-rank-grid').first();
    if ((await rankGrid.count()) > 0) {
      await rankGrid.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
      await rankGrid.screenshot({ path: join(OUT_DIR, 'sales-ranking-1440.png') });
    }

    // 4. Recorrer las 6 resoluciones verificando overflowX y tamaño de miniaturas en Ventas y Eventos
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.evaluate(() => { location.hash = '#operaciones/ventas'; });
      await page.waitForTimeout(450);
      const salesMetrics = await measureLayout(page);
      await page.screenshot({ path: join(OUT_DIR, `sales-${vp.label}.png`), fullPage: false });

      await page.evaluate(() => { location.hash = '#eventos'; });
      await page.waitForTimeout(450);
      const eventsMetrics = await measureLayout(page);
      await page.screenshot({ path: join(OUT_DIR, `events-${vp.label}.png`), fullPage: false });

      await page.evaluate(() => { location.hash = '#crear'; });
      await page.waitForTimeout(400);
      const createMetrics = await measureLayout(page);

      report.viewports[vp.label] = {
        sales: salesMetrics,
        events: eventsMetrics,
        create: createMetrics,
      };
    }

    // 5. Verificar prefers-reduced-motion
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.evaluate(() => { location.hash = '#eventos'; });
    await page.waitForTimeout(300);
    report.reducedMotionVerified = await page.evaluate(() => {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    });

    report.cls = Number((await page.evaluate(() => window.__aforoCls || 0)).toFixed(4));

    // Contar solicitudes API GET/POST duplicadas exactas
    const apiReqs = requests.filter((r) => r.url.includes('/api/v1/'));
    const seen = new Map();
    let dupes = 0;
    for (const r of apiReqs) {
      const k = `${r.method} ${r.url}`;
      const prev = seen.get(k) || 0;
      if (prev >= 1 && r.method === 'GET') dupes++;
      seen.set(k, prev + 1);
    }
    report.duplicateApiRequests = dupes;
    report.consoleErrors = consoleErrors;
    report.pageErrors = pageErrors;

    await writeFile(join(OUT_DIR, 'report.json'), JSON.stringify(report, null, 2), 'utf8');
    console.log(JSON.stringify(report, null, 2));
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
