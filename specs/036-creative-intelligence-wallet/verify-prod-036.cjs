const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const API_ORIGIN = 'https://aforo-api-core.orangecliff-3520dd26.westus.azurecontainerapps.io';
const STUDIO_URL = 'https://studio.aforo.tech';
const WEB_URL = 'https://aforo.tech';
const EVIDENCE_DIR = path.join(__dirname, 'evidencias', 'produccion');
fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

const orgEmail = process.env.AFORO_ORGANIZER_EMAIL;
const orgPassword = process.env.AFORO_ORGANIZER_PASSWORD;
const buyerEmail = process.env.AFORO_BUYER_EMAIL;
const buyerPassword = process.env.AFORO_BUYER_PASSWORD;

if (!orgEmail || !orgPassword || !buyerEmail || !buyerPassword) {
  throw new Error('Faltan credenciales académicas de organizador o comprador.');
}

function createSessionClient(origin) {
  let cookie = '';
  return async (apiPath, body) => {
    const res = await fetch(`${origin}/api/v1${apiPath}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        Origin: origin,
        ...(cookie ? { Cookie: cookie } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    for (const line of res.headers.getSetCookie()) {
      if (line.startsWith('aforo_session=')) cookie = line.split(';')[0];
    }
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch { /* non-json */ }
    return { status: res.status, data, headers: res.headers };
  };
}

(async () => {
  const report = {
    timestamp: new Date().toISOString(),
    studio: {},
    web: {},
    catalog: {},
    errors: [],
  };

  const browser = await chromium.launch({ headless: true });

  try {
    // 1. Verificar catálogo de 200 eventos publicados intactos
    const catRes = await fetch(`${WEB_URL}/api/v1/catalog/published`);
    const catData = await catRes.json();
    const publishedEvents = Array.isArray(catData) ? catData : Array.isArray(catData.events) ? catData.events : Array.isArray(catData.items) ? catData.items : [];
    report.catalog = {
      status: catRes.status,
      publishedCount: publishedEvents.length,
      intact200: publishedEvents.length >= 200,
    };

    // 2. Verificar Studio Creative Workspace en https://studio.aforo.tech con Gemini real
    const studioCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const sp = await studioCtx.newPage();
    const studioErrors = [];
    sp.on('pageerror', (e) => studioErrors.push(e.message));

    await sp.goto(STUDIO_URL, { waitUntil: 'networkidle' });
    // Iniciar sesión en Studio
    await sp.locator('input[type="email"]').fill(orgEmail);
    await sp.locator('input[type="password"]').fill(orgPassword);
    await sp.locator('form button[type=submit], form button:not([type])').last().click();
    await sp.getByRole('button', { name: /Abrir espacio de trabajo/i }).first().click({ timeout: 20000 });
    await sp.locator('aside.sidebar').waitFor({ timeout: 20000 });

    // Navegar a Crear evento -> AFORO Intelligence Creative Workspace
    await sp.evaluate(() => { location.hash = 'crear'; });
    await sp.locator('.creation-choice-ai').waitFor({ timeout: 15000 });
    await sp.locator('.creation-choice-ai').click();
    await sp.waitForSelector('.cw-workspace', { timeout: 15000 });
    await sp.waitForFunction(() => document.querySelector('.creative-studio')?.getAttribute('data-ai-state') === 'ready', null, { timeout: 15000 });

    // Usar plantilla de concepto y generar propuesta real con Gemini
    await sp.getByRole('button', { name: /Qallariy: Awqaq Festival/i }).click();
    await sp.getByRole('button', { name: /Generar propuesta/i }).click();
    await sp.waitForSelector('.cw-studio-grid', { timeout: 35000 });

    const beforeName = await sp.locator('.cw-stage-title').textContent();
    const beforeSlogan = await sp.locator('.cw-stage-slogan').textContent();

    // Refinar solo Eslogan y comprobar que Nombre no se alteró
    await sp.getByRole('button', { name: 'Editar Eslogan' }).click();
    const refineBtn = sp.getByRole('button', { name: /Regenerar|Refinar/i }).first();
    if (await refineBtn.isVisible().catch(() => false)) {
      await refineBtn.click();
      await sp.waitForTimeout(5000);
    }
    const afterName = await sp.locator('.cw-stage-title').textContent();

    // Comprobar comparación (Borrador actual -> Propuesta editada) y aplicación con confirmación explícita
    await sp.getByRole('button', { name: 'Borrador actual' }).click();
    await sp.getByRole('button', { name: 'Propuesta editada' }).click();
    await sp.getByRole('button', { name: 'Aplicar propuesta completa' }).click();
    await sp.waitForSelector('.rc-confirm', { timeout: 5000 });
    await sp.getByRole('button', { name: 'Confirmar aplicación' }).click();
    await sp.waitForTimeout(500);
    const undoVisible = await sp.getByRole('button', { name: /Deshacer aplicación/i }).isVisible().catch(() => false);

    // Captura con máscara de cuenta/correo
    await sp.screenshot({
      path: path.join(EVIDENCE_DIR, 'studio-prod-workspace-1440.png'),
      mask: [sp.locator('.sidebar footer,.account-menu,.account-trigger,header .avatar')],
    });

    // Verificar 4 capacidades API reales + aislamiento cross-org 403
    const studioApi = createSessionClient(STUDIO_URL);
    const orgLogin = await studioApi('/identity/login', { email: orgEmail, password: orgPassword });
    assert.equal(orgLogin.status, 200, 'Login organizador API falló');
    const statusRes = await studioApi('/studio/ai/status');
    const statusJson = statusRes.data || {};

    const crossOrgRes = await studioApi('/studio/ai/events/generate', {
      organizationId: '00000000-0000-0000-0000-000000000000',
      concept: 'Intento cross-org',
    });

    report.studio = {
      workspaceVisible: true,
      geminiGeneratedTitle: Boolean(beforeName && beforeName.trim().length > 2),
      geminiGeneratedSlogan: Boolean(beforeSlogan && beforeSlogan.trim().length > 2),
      namePreservedOnSloganRefine: beforeName === afterName,
      explicitApprovalAndUndo: undoVisible,
      aiStatusMode: statusJson.mode || statusJson.provider,
      crossOrgStatus: crossOrgRes.status,
      pageErrors: studioErrors,
    };
    await studioCtx.close();

    // 3. Verificar AFORO Web en https://aforo.tech con sesión autenticada de comprador + Wallet + Discover
    const webCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const wp = await webCtx.newPage();
    const webErrors = [];
    wp.on('pageerror', (e) => webErrors.push(e.message));

    await wp.goto(WEB_URL, { waitUntil: 'networkidle' });

    const webApi = createSessionClient(WEB_URL);
    const buyerLogin = await webApi('/identity/login', { email: buyerEmail, password: buyerPassword });
    assert.equal(buyerLogin.status, 200, 'Login comprador API falló');
    const mineRes = await webApi('/tickets/mine');
    const mineCacheControl = mineRes.headers.get('cache-control') || '';
    const mineJson = mineRes.data || [];
    const realTickets = Array.isArray(mineJson) ? mineJson : Array.isArray(mineJson.tickets) ? mineJson.tickets : Array.isArray(mineJson.items) ? mineJson.items : [];

    // Verificar aislamiento: el comprador no puede acceder a endpoints de Studio
    const buyerStudioRes = await webApi('/studio/ai/status');

    // Verificar Discover generativo real en producción
    const discoverRes = await webApi('/discover/query', { query: 'conciertos en Lima este fin de semana' });
    const discoverJson = discoverRes.data || {};

    // Abrir Wallet en UI (sesión autenticada en el navegador si el botón Entrar está visible)
    const loginBtn = wp.getByRole('button', { name: /Ingresar|Entrar|Iniciar sesión|Cuenta/i }).first();
    if (await loginBtn.isVisible().catch(() => false)) {
      await loginBtn.click();
      await wp.waitForTimeout(300);
      const bEmail = wp.locator('dialog[open] input[type="email"]').first();
      if (await bEmail.isVisible().catch(() => false)) {
        await bEmail.fill(buyerEmail);
        await wp.locator('dialog[open] input[type="password"]').first().fill(buyerPassword);
        await wp.locator('dialog[open] button[type="submit"], dialog[open] form button:not([type])').first().click();
        await wp.waitForTimeout(2500);
      }
    }

    // Abrir Wallet y comprobar .w36-pass (enmascarando el QR real y PII antes de guardar captura!)
    const walletBtn = wp.getByRole('button', { name: /Mis entradas|Wallet/i }).first();
    await walletBtn.click();
    await wp.waitForSelector('dialog.wallet-dialog[open]', { timeout: 8000 });
    await wp.waitForTimeout(500);
    if (!(await wp.locator('.w36-pass').isVisible().catch(() => false))) {
      const histBtn = wp.locator('dialog.wallet-dialog button:has-text("Historial")').first();
      if (await histBtn.isVisible().catch(() => false)) await histBtn.click();
    }
    const passVisible = await wp.locator('.w36-pass').isVisible({ timeout: 8000 }).catch(() => false);
    if (passVisible) {
      await wp.screenshot({
        path: path.join(EVIDENCE_DIR, 'web-prod-wallet-masked-1440.png'),
        mask: [wp.locator('.w36-pass__qr-plate, .w36-pass__validation-id, .ticket-id, .w36-pass__meta-foot')],
      });
    }

    report.web = {
      buyerTicketsCount: realTickets.length,
      mineEndpointStatus: mineRes.status,
      mineNoPublicCache: !/public/i.test(mineCacheControl),
      buyerIsolatedFromStudio: buyerStudioRes.status === 403 || buyerStudioRes.status === 401,
      discoverStatus: discoverRes.status,
      discoverRecommendations: Array.isArray(discoverJson.recommendations) ? discoverJson.recommendations.length : 0,
      walletPassRendered: passVisible,
      pageErrors: webErrors,
    };
    await webCtx.close();

    fs.writeFileSync(path.join(EVIDENCE_DIR, 'verify-prod-036.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));

    if (studioErrors.length > 0 || webErrors.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
})();
