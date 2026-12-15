const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const EVIDENCE_DIR = path.join(__dirname, 'evidencias');
fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    // 1. Escritorio 1440x900: lazy chunk, consulta generativa real, refinamiento sucesivo, navegación y conservación de hilo
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errs = [];
    const lazyReqs = [];
    const discoverResponses = [];

    page.on('pageerror', (e) => errs.push(e.message));
    page.on('request', (req) => {
      if (req.url().includes('FloatingDiscoverWidget')) lazyReqs.push(req.url());
    });
    page.on('response', async (res) => {
      if (res.url().includes('/catalog/discover') && res.request().method() === 'POST') {
        try {
          discoverResponses.push({ status: res.status(), body: await res.json() });
        } catch {}
      }
    });

    await page.goto('https://aforo.tech', { waitUntil: 'networkidle' });
    assert.equal(await page.locator('.discover-shell').count(), 0, 'No debe existir bloque inline Discover en /');
    assert.equal(lazyReqs.length, 0, 'FloatingDiscoverWidget no debe cargarse antes de abrir');

    // Abrir desde el launcher flotante
    await page.locator('.fd-launcher').click();
    await page.waitForSelector('.fd-window', { timeout: 10000 });
    assert.ok(lazyReqs.length >= 1, 'FloatingDiscoverWidget debe cargarse bajo demanda al abrir');

    // Turno 1: Comparar eventos (consulta generativa real a Gemini)
    await page.getByRole('button', { name: 'Comparar eventos' }).click();
    await page.waitForSelector('.fd-msg--assistant', { timeout: 25000 });
    await page.waitForTimeout(400);

    // Turno 2: Refinamiento conversacional sucesivo
    await page.locator('#fd-input').fill('Opciones en Lima hasta S/ 150');
    await page.locator('.fd-composer__send').click();
    await page.waitForFunction(() => document.querySelectorAll('.fd-msg--assistant').length >= 2, null, { timeout: 25000 });
    await page.waitForTimeout(300);

    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'prod-discover-1440.png') });

    // Minimizar, navegar a /eventos, verificar ausencia de inline y reabrir conservando los 2 turnos
    await page.getByRole('button', { name: 'Minimizar asistente' }).click();
    await page.locator('a[href="/eventos"]:visible').first().click();
    await page.waitForLoadState('networkidle');
    assert.equal(await page.locator('.discover-shell').count(), 0, 'No debe existir bloque inline Discover en /eventos');

    await page.locator('.fd-launcher--minimized').click();
    await page.waitForSelector('.fd-window', { timeout: 5000 });
    const turnsAfterNav = await page.locator('.fd-turn').count();
    assert.ok(turnsAfterNav >= 2, `Se esperaban >= 2 turnos conservados tras navegar, se encontraron ${turnsAfterNav}`);
    await ctx.close();

    // 2. Móvil 390x844: pantalla completa + convivencia con Wallet
    const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const mPage = await mCtx.newPage();
    const mErrs = [];
    mPage.on('pageerror', (e) => mErrs.push(e.message));

    await mPage.goto('https://aforo.tech', { waitUntil: 'networkidle' });
    await mPage.locator('.fd-launcher').click();
    await mPage.waitForSelector('.fd-window', { timeout: 10000 });
    const mBox = await mPage.locator('.fd-window').boundingBox();
    await mPage.screenshot({ path: path.join(EVIDENCE_DIR, 'prod-discover-mobile-390.png') });

    await mPage.getByRole('button', { name: 'Minimizar asistente' }).click();
    await mPage.getByRole('button', { name: /Mis entradas|Wallet/i }).first().click();
    await mPage.waitForSelector('dialog[open]', { timeout: 8000 });
    const suppressedOnMobileModal = (await mPage.locator('.fd-root').getAttribute('data-fd-suppressed')) === 'true';
    await mCtx.close();

    const report = {
      timestamp: new Date().toISOString(),
      url: 'https://aforo.tech',
      deploymentId: 'dpl_29wbwa43qQ24wymYwuLsAQxnMvsr',
      inlineDiscoverRemoved: true,
      lazyLoadedOnDemand: true,
      liveApiCalls: discoverResponses.map((r) => ({
        status: r.status,
        mode: r.body?.mode ?? null,
        recommendations: r.body?.recommendations?.length ?? 0,
        comparisonRows: r.body?.comparison?.length ?? 0,
      })),
      turnsPreservedAfterNav: turnsAfterNav,
      mobilePanelWidth: Math.round(mBox.width),
      mobilePanelHeight: Math.round(mBox.height),
      suppressedOnMobileModal,
      pageErrors: [...errs, ...mErrs],
    };

    fs.writeFileSync(path.join(EVIDENCE_DIR, 'prod-verify-037.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    assert.equal(report.pageErrors.length, 0);
    assert.equal(suppressedOnMobileModal, true);
  } finally {
    await browser.close();
  }
})();
