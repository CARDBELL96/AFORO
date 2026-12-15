const { chromium } = require('playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const EVIDENCE_DIR = path.join(__dirname, 'evidencias', 'ayacucho-regional');
fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const errs = [];
    const discoverReplies = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('response', async (r) => {
      if (r.url().includes('/catalog/discover') && r.request().method() === 'POST') {
        try {
          discoverReplies.push({ status: r.status(), body: await r.json() });
        } catch {}
      }
    });

    // 1. Verificar eventos de Ayacucho en API pública de catálogo
    const catRes = await fetch('https://aforo.tech/api/v1/catalog/published');
    const catJson = await catRes.json();
    const allEvents = Array.isArray(catJson) ? catJson : catJson.events || [];
    const ayacuchoEvents = allEvents.filter((e) =>
      JSON.stringify(e).toLowerCase().includes('ayacucho') || JSON.stringify(e).toLowerCase().includes('huamanga'),
    );

    // 2. Verificar Escena Local (/escena-local) filtrando Ayacucho
    await page.goto('https://aforo.tech/escena-local', { waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    const ayacuchoBtn = page.getByRole('button', { name: /Ayacucho/i }).first();
    if (await ayacuchoBtn.isVisible().catch(() => false)) {
      await ayacuchoBtn.click();
      await page.waitForTimeout(500);
    }
    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'ayacucho-escena-local-1440.png') });

    // 3. Verificar catálogo filtrado por ciudad Ayacucho (/eventos?city=Ayacucho) y navegación hacia ficha comercial
    await page.goto('https://aforo.tech/eventos?city=Ayacucho', { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    const ayacuchoCardsCount = await page.locator('main a[href^="/eventos/"]').count();
    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'ayacucho-eventos-1440.png') });

    const firstHref = await page.locator('main a[href^="/eventos/"]').first().getAttribute('href');
    if (firstHref) {
      await page.goto(`https://aforo.tech${firstHref}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(400);
    }
    const detailHeading = await page.locator('h1').first().textContent();

    // 4. Verificar AFORO Discover flotante consultando eventos en Ayacucho
    await page.locator('.fd-launcher').click();
    await page.waitForSelector('.fd-window', { timeout: 10000 });
    await page.locator('#fd-input').fill('Conciertos y eventos culturales en Ayacucho');
    await page.locator('.fd-composer__send').click();
    await page.waitForSelector('.fd-msg--assistant', { timeout: 25000 });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'ayacucho-discover-1440.png') });

    const report = {
      timestamp: new Date().toISOString(),
      url: 'https://aforo.tech',
      totalPublishedCatalog: allEvents.length,
      ayacuchoCatalogMatches: ayacuchoEvents.length,
      ayacuchoSampleTitles: ayacuchoEvents.slice(0, 6).map((e) => e.title || e.name),
      ayacuchoEventsPageCards: ayacuchoCardsCount,
      navigatedEventHref: firstHref,
      navigatedEventHeading: detailHeading ? detailHeading.trim() : null,
      discoverAyacucho: discoverReplies.map((r) => ({
        status: r.status,
        mode: r.body?.mode ?? null,
        recommendations: r.body?.recommendations?.length ?? 0,
        localSceneLink: r.body?.localSceneLink ?? null,
      })),
      demoDistinctionNote:
        'Los eventos listados corresponden a la cartelera académica/DEMO publicada en API Core v1.1.0; no representan venta oficial ni impacto comercial real medido.',
      pageErrors: errs,
    };

    fs.writeFileSync(path.join(EVIDENCE_DIR, 'ayacucho-regional-report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    assert.equal(errs.length, 0);
    assert.ok(ayacuchoEvents.length >= 1, 'Debe haber eventos de Ayacucho en el catálogo publicado');
    await ctx.close();
  } finally {
    await browser.close();
  }
})();
