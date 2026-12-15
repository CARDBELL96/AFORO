const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const origin = 'https://studio.aforo.tech';
const dir = path.join(__dirname, 'evidencias', 'publicado');
fs.mkdirSync(dir, { recursive: true });

const email = process.env.AFORO_ORGANIZER_EMAIL;
const password = process.env.AFORO_ORGANIZER_PASSWORD;
if (!email || !password) throw new Error('Faltan credenciales académicas de organizador en variables de proceso.');

const maskLocators = (p) => [p.locator('.sidebar footer,.account-menu,.account-trigger,header .avatar')];

(async () => {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await context.newPage();
    const report = {
      timestamp: new Date().toISOString(),
      origin,
      statusMode: null,
      aiCalls: [],
      errors: [],
      capabilities: {},
      security: {},
      hashes: {},
    };

    p.on('pageerror', (err) => report.errors.push('pageerror:' + err.name));
    p.on('console', (msg) => {
      if (msg.type() === 'error' && !/401|403/.test(msg.text())) report.errors.push('console:' + msg.text().slice(0, 120));
    });
    p.on('response', async (r) => {
      const url = new URL(r.url());
      if (url.pathname.includes('/api/v1/studio/ai/')) {
        let mode = null;
        let errorCode = null;
        try {
          const json = await r.json();
          mode = json.mode ?? null;
          errorCode = json.error?.code ?? null;
        } catch {}
        report.aiCalls.push({ path: url.pathname, status: r.status(), mode, errorCode });
        if (url.pathname.endsWith('/ai/status') && r.ok()) report.statusMode = mode;
      }
    });

    // 1. Login autenticado en studio.aforo.tech
    await p.goto(origin, { waitUntil: 'networkidle' });
    await p.locator('input[type=email]').fill(email);
    await p.locator('input[type=password]').fill(password);
    await p.locator('form button[type=submit], form button:not([type])').last().click();
    await p.getByRole('button', { name: /Abrir espacio de trabajo/i }).first().click();
    await p.locator('aside.sidebar').waitFor({ timeout: 20000 });

    // 2. Capacidad 1 y 2: Creación asistida + Identidad comercial + Regeneración por campo + Aprobación humana
    await p.evaluate(() => { location.hash = 'crear'; });
    await p.locator('.creation-choice-ai').waitFor({ timeout: 15000 });
    await p.locator('.creation-choice-ai').click();
    await p.locator('.creative-studio').waitFor({ timeout: 15000 });
    await p.waitForFunction(() => document.querySelector('.creative-studio')?.getAttribute('data-ai-state') === 'ready', null, { timeout: 15000 });

    // Seleccionar ejemplo Qallariy
    await p.getByRole('button', { name: 'Qallariy: Awqaq Festival' }).click();
    const proposalRespPromise = p.waitForResponse((r) => r.url().includes('/api/v1/studio/ai/events/proposal'), { timeout: 30000 });
    await p.getByRole('button', { name: /Generar propuesta/i }).click();
    const sawBusy = await p.locator('.ai-status[data-ai-state="busy"]').isVisible().catch(() => false);
    const proposalResp = await proposalRespPromise;
    assert.equal(proposalResp.status(), 200, 'events/proposal debe devolver 200');
    const proposalJson = await proposalResp.json();
    assert.equal(proposalJson.mode, 'generative');
    assert.equal(Object.keys(proposalJson.data).length, 15);
    await p.locator('.creative-review').waitFor({ timeout: 15000 });
    await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(dir, '01-event-proposal.jpg'), mask: maskLocators(p), fullPage: false });
    report.capabilities.eventsProposal = {
      ok: true,
      sawBusyMotionState: sawBusy,
      mode: proposalJson.mode,
      fieldCount: Object.keys(proposalJson.data).length,
      name: proposalJson.data.name,
      palette: [proposalJson.data.primaryColor, proposalJson.data.secondaryColor, proposalJson.data.accentColor],
    };

    // Regeneración por campo (Eslogan)
    const editSloganBtn = p.getByRole('button', { name: 'Editar Eslogan' });
    await editSloganBtn.click();
    const refineRespPromise = p.waitForResponse((r) => r.url().includes('/api/v1/studio/ai/events/refine'), { timeout: 30000 });
    await p.getByRole('button', { name: /Regenerar/i }).click();
    const refineResp = await refineRespPromise;
    assert.equal(refineResp.status(), 200, 'events/refine debe devolver 200');
    const refineJson = await refineResp.json();
    assert.equal(refineJson.mode, 'generative');
    assert.deepEqual(Object.keys(refineJson.data), ['slogan']);

    // Aprobación humana explícita
    await p.getByRole('button', { name: 'Aplicar propuesta completa' }).click();
    await p.locator('.rc-confirm').waitFor({ timeout: 5000 });
    await p.getByRole('button', { name: 'Confirmar aplicación' }).click();
    await p.locator('.creative-confirmation').waitFor({ timeout: 5000 });
    await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(dir, '02-event-refined-applied.jpg'), mask: maskLocators(p), fullPage: false });
    report.capabilities.eventsRefineAndHumanApproval = {
      ok: true,
      mode: refineJson.mode,
      refinedSlogan: refineJson.data.slogan,
      humanApprovalConfirmed: true,
    };

    // 3. Capacidad 3: Propuesta de distribución de recintos (Paso 4 del Builder)
    // Completar fecha, hora y ubicación local en el borrador (Intelligence nunca inventa fechas ni sedes verificadas)
    await p.getByRole('button', { name: /Fecha, horario y ubicación/i }).first().click();
    await p.locator('input[type="date"]').first().waitFor({ timeout: 10000 });
    await p.locator('input[type="date"]').first().fill('2026-12-28');
    await p.locator('input[type="time"]').first().fill('20:00');
    const venueSelect = p.locator('.geo-builder select').first();
    if (await venueSelect.isVisible().catch(() => false)) {
      const firstVal = await venueSelect.locator('option:not([disabled])').first().getAttribute('value');
      if (firstVal) {
        p.once('dialog', (d) => d.accept());
        await venueSelect.selectOption(firstVal);
      }
    } else {
      await p.locator('.geo-picker input').first().fill('Explanada Ayacucho');
      await p.getByRole('button', { name: /Confirmar ubicación/i }).click();
    }
    await p.getByRole('button', { name: /Recinto y distribución/i }).first().click();
    await p.locator('.ai-panel summary', { hasText: 'Sugerir sectores con AFORO Intelligence' }).waitFor({ timeout: 15000 });
    await p.locator('.ai-panel summary', { hasText: 'Sugerir sectores con AFORO Intelligence' }).click();
    await p.waitForFunction(() => document.querySelector('.ai-panel')?.getAttribute('data-ai-state') === 'ready', null, { timeout: 15000 });
    const venueRespPromise = p.waitForResponse((r) => r.url().includes('/api/v1/studio/ai/venues/suggest'), { timeout: 30000 });
    await p.getByRole('button', { name: 'Generar distribución' }).click();
    const venueResp = await venueRespPromise;
    assert.equal(venueResp.status(), 200, 'venues/suggest debe devolver 200');
    const venueJson = await venueResp.json();
    assert.equal(venueJson.mode, 'generative');
    await p.locator('.ai-venue-result').waitFor({ timeout: 15000 });
    await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(dir, '03-venue-suggest.jpg'), mask: maskLocators(p), fullPage: false });
    report.capabilities.venuesSuggest = {
      ok: true,
      mode: venueJson.mode,
      template: venueJson.data.template,
      sectorsCount: venueJson.data.sectors.length,
      totalCapacity: venueJson.data.sectors.reduce((s, x) => s + x.capacity, 0),
    };

    // 4. Capacidad 4: Análisis inteligente de ventas
    await p.evaluate(() => { location.hash = 'operaciones/ventas'; });
    await p.locator('.sales-analytics').waitFor({ timeout: 15000 });
    const salesSummary = p.locator('.ai-panel summary', { hasText: 'Analizar filtros con AFORO Intelligence' });
    await salesSummary.scrollIntoViewIfNeeded();
    await salesSummary.click();
    await p.waitForFunction(() => {
      const panel = [...document.querySelectorAll('.ai-panel')].find((el) => el.textContent?.includes('Analizar filtros'));
      return panel?.getAttribute('data-ai-state') === 'ready';
    }, null, { timeout: 15000 });

    let salesPayloadHasNoPii = false;
    const salesReqPromise = p.waitForRequest((req) => req.url().includes('/api/v1/studio/ai/sales/insights'), { timeout: 15000 });
    const salesRespPromise = p.waitForResponse((r) => r.url().includes('/api/v1/studio/ai/sales/insights'), { timeout: 30000 });
    await p.getByRole('button', { name: 'Generar análisis' }).click();
    const salesReq = await salesReqPromise;
    const rawReqBody = salesReq.postData() || '';
    salesPayloadHasNoPii = rawReqBody.includes('"demo":"DEMO"') && !/@/.test(rawReqBody);
    const salesResp = await salesRespPromise;
    assert.equal(salesResp.status(), 200, 'sales/insights debe devolver 200');
    const salesJson = await salesResp.json();
    assert.equal(salesJson.mode, 'generative');
    await p.locator('.ai-results').waitFor({ timeout: 15000 });
    await p.locator('.ai-results').scrollIntoViewIfNeeded();
    await p.waitForTimeout(250);
    await p.screenshot({ path: path.join(dir, '04-sales-insights.jpg'), mask: maskLocators(p), fullPage: false });
    report.capabilities.salesInsights = {
      ok: true,
      mode: salesJson.mode,
      payloadDemoWithoutPii: salesPayloadHasNoPii,
      observationsCount: salesJson.data.observations.length,
      recommendationsCount: salesJson.data.recommendations.length,
      limitationsCount: salesJson.data.limitations.length,
    };

    // 5. Seguridad: aislamiento entre organizaciones (UUID ajeno -> 403)
    const crossOrgStatus = await p.evaluate(async () => {
      const res = await fetch('/api/v1/studio/ai/status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ organizationId: '00000000-0000-4000-8000-000000000001' }),
      });
      return res.status;
    });
    assert.equal(crossOrgStatus, 403, 'Organización ajena debe devolver 403');
    report.security.crossOrgIsolationStatus = crossOrgStatus;

    // 6. Integridad de assets publicados y cero fugas de GEMINI_API_KEY
    const dist = path.join(__dirname, '../../studio/dist/assets');
    let leakedAssets = 0;
    for (const file of fs.readdirSync(dist).filter((f) => /\.(js|css)$/.test(f))) {
      const localBuf = fs.readFileSync(path.join(dist, file));
      const local = crypto.createHash('sha256').update(localBuf).digest('hex');
      const response = await context.request.get(origin + '/assets/' + file);
      const remoteBuf = await response.body();
      const remote = crypto.createHash('sha256').update(remoteBuf).digest('hex');
      if (/GEMINI_API_KEY|AIza[0-9A-Za-z_-]{20,}/.test(remoteBuf.toString('utf8'))) leakedAssets++;
      report.hashes[file] = { local, remote, match: local === remote };
    }
    const mismatched = Object.keys(report.hashes).filter((k) => !report.hashes[k].match);
    assert.equal(mismatched.length, 0, 'Assets remotos deben coincidir con studio/dist: ' + mismatched.join(','));
    assert.equal(leakedAssets, 0, 'Cero fugas de secretos en assets');
    report.security.leakedAssets = leakedAssets;
    report.security.matchedAssets = Object.keys(report.hashes).length;

    fs.writeFileSync(path.join(dir, 'prod-report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify({
      statusMode: report.statusMode,
      capabilities: report.capabilities,
      security: report.security,
      errors: report.errors,
    }, null, 2));
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error('PROD VERIFY FAILED:', err.name, err.message);
  process.exitCode = 1;
});
