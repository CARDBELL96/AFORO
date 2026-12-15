/**
 * Spec Kit 029 — Verificación visual y funcional de Administrador Plus (AFORO Studio)
 *
 * Ejecuta Studio real (Vite con VITE_AFORO_STUDIO_CORE=1) contra un servidor API Core local
 * con autenticación real por cookie HttpOnly y datos realistas + textos extensos de estrés.
 *
 * Uso:
 *   AFORO_CAPTURE_STAGE=antes node specs/029-admin-plus-ui-redesign/verify-admin-plus.cjs
 *   AFORO_CAPTURE_STAGE=despues node specs/029-admin-plus-ui-redesign/verify-admin-plus.cjs
 */
const http = require('node:http');
const { spawn } = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { mkdir, writeFile } = require('node:fs/promises');
const { join, resolve } = require('node:path');
const { chromium } = require('@playwright/test');

const root = resolve(__dirname, '../..');
const stage = process.env.AFORO_CAPTURE_STAGE || 'despues';
const strictMode = stage !== 'antes';
const outDir = join(__dirname, 'evidencias', stage);

const VIEWPORTS = [
  { width: 360, height: 800, label: '360' },
  { width: 390, height: 844, label: '390' },
  { width: 768, height: 1024, label: '768' },
  { width: 1024, height: 900, label: '1024' },
  { width: 1440, height: 900, label: '1440' },
  { width: 1920, height: 1080, label: '1920' },
];

const ADMIN_EMAIL = 'admin.plus.verificacion@aforo.pe';
const ADMIN_PASSWORD = 'AforoAdmin2026!Secure#99';
const ADMIN_NAME = 'Valeria Alejandra Quispe-Mendoza';

function createFixtureState() {
  const adminId = '00000000-0000-4000-8000-000000000001';
  const org1Id = '10000000-0000-4000-8000-000000000001';
  const org2Id = '10000000-0000-4000-8000-000000000002';
  const org3Id = '10000000-0000-4000-8000-000000000003';
  const org4Id = '10000000-0000-4000-8000-000000000004';

  const u2 = '20000000-0000-4000-8000-000000000002';
  const u3 = '20000000-0000-4000-8000-000000000003';
  const u4 = '20000000-0000-4000-8000-000000000004';
  const u5 = '20000000-0000-4000-8000-000000000005';
  const u6 = '20000000-0000-4000-8000-000000000006';
  const u7 = '20000000-0000-4000-8000-000000000007';

  const directory = [
    {
      id: org1Id,
      name: 'Asociación Cultural y Productora Internacional de Conciertos Andinos Contemporáneos del Perú S.A.C.',
      suspended: false,
      owners: [adminId, u2],
    },
    {
      id: org2Id,
      name: 'EPIS Producciones Universitarias UNSCH',
      suspended: true,
      owners: [u2],
    },
    {
      id: org3Id,
      name: 'Escena Ayacucho & Sur Andino E.I.R.L.',
      suspended: false,
      owners: [adminId],
    },
    {
      id: org4Id,
      name: 'Colectivo Sinfónico Metropolitano de Lima y Callao',
      suspended: false,
      owners: [u2],
    },
  ];

  const accounts = [
    {
      id: adminId,
      name: ADMIN_NAME,
      email: ADMIN_EMAIL,
      suspended: false,
      verified: true,
      administrativelyActivated: false,
      mustChangePassword: false,
      admin: true,
      roles: ['ORGANIZER'],
      organizations: [
        { id: org1Id, name: directory[0].name, role: 'ORGANIZER' },
        { id: org3Id, name: directory[2].name, role: 'ORGANIZER' },
      ],
    },
    {
      id: u2,
      name: 'Maximiliano Sebastián Valdivieso-Quispe de la Torre',
      email: 'maximiliano.sebastian.valdivieso.quispe@productora-internacional-eventos.pe',
      suspended: false,
      verified: true,
      administrativelyActivated: false,
      mustChangePassword: false,
      admin: false,
      roles: ['ORGANIZER'],
      organizations: [
        { id: org1Id, name: directory[0].name, role: 'ORGANIZER' },
        { id: org2Id, name: directory[1].name, role: 'ORGANIZER' },
        { id: org4Id, name: directory[3].name, role: 'ORGANIZER' },
      ],
    },
    {
      id: u3,
      name: 'Organizador de prueba con activación académica administrativa',
      email: 'organizador.academico.extenso.2026@aforo.example',
      suspended: false,
      verified: false,
      administrativelyActivated: true,
      mustChangePassword: true,
      admin: false,
      roles: ['ORGANIZER'],
      organizations: [{ id: org3Id, name: directory[2].name, role: 'ORGANIZER' }],
    },
    {
      id: u4,
      name: 'Valery Fernanda Sánchez-Huamán',
      email: 'valery.fernanda.sanchez.huaman.operaciones@access-control-ayacucho.pe',
      suspended: false,
      verified: true,
      administrativelyActivated: false,
      mustChangePassword: false,
      admin: false,
      roles: ['GATE_OPERATOR'],
      organizations: [{ id: org1Id, name: directory[0].name, role: 'GATE_OPERATOR' }],
      assignments: [
        {
          id: 'asg-1',
          organizationId: org1Id,
          eventId: 'ev-1',
          eventName: 'Festival Internacional de Música Andina Contemporánea, Fusión Sinfónica y Artes Escénicas Ayacucho 2026',
          gate: 'Puerta Principal Norte — Acceso Preferencial',
          sectorId: 'sec-vip',
        },
      ],
    },
    {
      id: u5,
      name: 'Cristóbal Alejandro Paredes-Montoya',
      email: 'cristobal.paredes.operador.sin.asignaciones@aforo.example',
      suspended: false,
      verified: false,
      administrativelyActivated: true,
      mustChangePassword: true,
      admin: false,
      roles: ['GATE_OPERATOR'],
      organizations: [{ id: org3Id, name: directory[2].name, role: 'GATE_OPERATOR' }],
      assignments: [],
    },
    {
      id: u6,
      name: 'Camila Lucía Rojas-Cárdenas (Cuenta suspendida de prueba)',
      email: 'camila.lucia.rojas.cardenas.compradora@correo-extenso-peru.org.pe',
      suspended: true,
      verified: true,
      administrativelyActivated: false,
      mustChangePassword: false,
      admin: false,
      roles: [],
    },
    {
      id: u7,
      name: 'Diego Fernando Morales-Gutiérrez',
      email: 'diego.morales.asistente.verificado@gmail.com',
      suspended: false,
      verified: false,
      administrativelyActivated: false,
      mustChangePassword: false,
      admin: false,
      roles: [],
    },
  ];

  const events = {
    published: 42,
    recent: [
      {
        id: 'ev-1',
        organizationId: org1Id,
        title: 'Festival Internacional de Música Andina Contemporánea, Fusión Sinfónica y Artes Escénicas Ayacucho 2026 — Edición Especial',
        published: true,
        publishedEventId: 'ev-1',
        lifecycleStatus: 'published',
        sectors: [{ id: 'sec-vip', name: 'Zona VIP Escenario' }, { id: 'sec-gen', name: 'General Campo' }],
      },
      {
        id: 'ev-2',
        organizationId: org3Id,
        title: 'Noche de Salsa Tropical y Orquestas Invitadas del Sur en Estadio Ciudad de Cumaná',
        published: true,
        publishedEventId: 'ev-2',
        lifecycleStatus: 'published',
        sectors: [{ id: 'sec-gen', name: 'General' }],
      },
      {
        id: 'ev-3',
        organizationId: org4Id,
        title: 'Carnaval Tradicional, Comparsas Institucionales y Cultura en Vivo Cusco — Gran Estelar Nocturno',
        published: false,
        lifecycleStatus: 'draft',
        sectors: [{ id: 'sec-pla', name: 'Platea' }],
      },
      {
        id: 'ev-4',
        organizationId: org2Id,
        title: 'Armonía 10 — Gira Nacional 54 Aniversario con Producción Audiovisual Completa',
        published: true,
        publishedEventId: 'ev-4',
        lifecycleStatus: 'published',
        sectors: [{ id: 'sec-box', name: 'Box Platinum' }],
      },
    ],
  };

  const audit = [
    {
      id: 'aud-0001-9f3a-4c1b',
      actor: adminId,
      action: `createManagedAccount:ORGANIZER:${org1Id}`,
      target: u2,
      at: '2026-12-11T18:45:12.000Z',
    },
    {
      id: 'aud-0002-7b2e-8a9d',
      actor: adminId,
      action: 'suspendOrganization',
      target: org2Id,
      at: '2026-12-11T17:30:05.000Z',
    },
    {
      id: 'aud-0003-5d1c-2e4f',
      actor: adminId,
      action: `createManagedAccount:GATE_OPERATOR:${org3Id}`,
      target: u5,
      at: '2026-12-11T16:12:44.000Z',
    },
    {
      id: 'aud-0004-3a8b-6c7e',
      actor: adminId,
      action: 'resetTemporaryPassword',
      target: u3,
      at: '2026-12-11T14:22:19.000Z',
    },
    {
      id: 'aud-0005-1e9f-0b3a',
      actor: adminId,
      action: `addOwner:${org1Id}`,
      target: u2,
      at: '2026-12-10T22:10:00.000Z',
    },
    {
      id: 'aud-0006-8c4d-5f2b',
      actor: adminId,
      action: 'revokeSessions',
      target: u6,
      at: '2026-12-10T20:05:31.000Z',
    },
    {
      id: 'aud-0007-2a1b-9e6c',
      actor: adminId,
      action: 'updateManagedAccount',
      target: u4,
      at: '2026-12-09T19:15:48.000Z',
    },
    {
      id: 'aud-0008-6f7a-4d3e',
      actor: adminId,
      action: 'renameOrganization',
      target: org1Id,
      at: '2026-12-09T15:00:00.000Z',
    },
    {
      id: 'aud-0009-4b5c-1a2d',
      actor: adminId,
      action: 'suspendAccount',
      target: u6,
      at: '2026-12-08T11:40:20.000Z',
    },
  ];

  return {
    organizations: directory.length,
    organizers: accounts.filter(a => !a.suspended && (a.admin || a.roles.includes('ORGANIZER'))).length,
    operators: accounts.filter(a => !a.suspended && a.roles.includes('GATE_OPERATOR')).length,
    invitations: 2,
    suspendedOrganizations: directory.filter(o => o.suspended).length,
    directory,
    accounts,
    events,
    audit,
    integrations: {
      database: { status: 'active', label: 'PostgreSQL 16 (fuente de verdad)' },
      cache: { status: 'not_configured', label: 'Redis auxiliar sin configurar en este entorno' },
      mail: { status: 'local_outbox', label: 'Buzón local de desarrollo (sin envío externo)' },
      payments: { status: 'academic_simulation', label: 'Simulación académica local' },
      intelligence: { status: 'not_configured', label: 'Gemini API sin configurar' },
      policies: {
        environment: 'development',
        allowUnverifiedBuyers: true,
        demoAuth: false,
      },
    },
  };
}

function startApiServer(port) {
  const state = createFixtureState();
  const validToken = `aforo-admin-${randomUUID()}`;
  const cookieName = 'aforo_session';

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://127.0.0.1:${port}`);
    const origin = req.headers.origin;
    if (origin) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Idempotency-Key');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }

    const send = (status, data, extraHeaders = {}) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', ...extraHeaders });
      res.end(JSON.stringify(data));
    };

    const readBody = () => new Promise(resolveBody => {
      let raw = '';
      req.on('data', chunk => { raw += chunk; });
      req.on('end', () => {
        try { resolveBody(raw ? JSON.parse(raw) : {}); }
        catch { resolveBody({}); }
      });
    });

    const cookieHeader = req.headers.cookie || '';
    const authenticated = cookieHeader.includes(`${cookieName}=${validToken}`);

    if (req.method === 'POST' && url.pathname === '/api/v1/identity/login') {
      const body = await readBody();
      if (body.email === ADMIN_EMAIL && body.password === ADMIN_PASSWORD) {
        return send(200, {
          email: ADMIN_EMAIL,
          name: ADMIN_NAME,
          verified: true,
          administrativelyActivated: false,
          mustChangePassword: false,
        }, {
          'Set-Cookie': `${cookieName}=${validToken}; Path=/api/v1; HttpOnly; SameSite=Lax`,
        });
      }
      return send(401, { error: { code: 'INVALID_CREDENTIALS', message: 'Credenciales inválidas.' } });
    }

    if (req.method === 'POST' && url.pathname === '/api/v1/identity/logout') {
      return send(200, { ok: true }, {
        'Set-Cookie': `${cookieName}=; Path=/api/v1; Max-Age=0; HttpOnly; SameSite=Lax`,
      });
    }

    if (!authenticated) {
      return send(401, { error: { code: 'UNAUTHORIZED', message: 'Sesión requerida.' } });
    }

    if (req.method === 'GET' && url.pathname === '/api/v1/identity/profile') {
      return send(200, {
        email: ADMIN_EMAIL,
        name: ADMIN_NAME,
        verified: true,
        administrativelyActivated: false,
        mustChangePassword: false,
      });
    }

    if (req.method === 'GET' && url.pathname === '/api/v1/studio/admin/overview') {
      return send(200, state);
    }

    return send(404, { error: { code: 'NOT_FOUND', message: 'Ruta no encontrada.' } });
  });

  return new Promise(resolveServer => {
    server.listen(port, '127.0.0.1', () => resolveServer(server));
  });
}

function startStudioVite(studioPort, apiPort) {
  const entry = join(root, 'studio', 'node_modules', 'vite', 'bin', 'vite.js');
  return spawn(process.execPath, [entry, '--port', String(studioPort), '--strictPort'], {
    cwd: join(root, 'studio'),
    windowsHide: true,
    stdio: 'pipe',
    env: {
      ...process.env,
      PORT: String(studioPort),
      VITE_AFORO_STUDIO_CORE: '1',
      AFORO_DEV_API_TARGET: `http://127.0.0.1:${apiPort}`,
    },
  });
}

async function waitForHttp(url) {
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise(r => setTimeout(r, 250));
  }
  throw new Error(`No respondió ${url}`);
}

async function auditLayout(page, sectionName, viewportLabel) {
  return page.evaluate(({ sectionName, viewportLabel }) => {
    const issues = [];
    const docOverflow = document.documentElement.scrollWidth - window.innerWidth;
    if (docOverflow > 1) {
      issues.push({
        type: 'horizontal_overflow',
        section: sectionName,
        viewport: viewportLabel,
        overflowPx: Math.round(docOverflow),
      });
    }

    // Check badges for absurd vertical wrapping / squashing (e.g. "Activo" -> A\nc\nt\ni\nv\no)
    document.querySelectorAll('.admin-badge').forEach(badge => {
      const rect = badge.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const text = (badge.textContent || '').trim();
      if (rect.height > 40 || (text.length >= 4 && rect.width < 36)) {
        issues.push({
          type: 'deformed_badge',
          section: sectionName,
          viewport: viewportLabel,
          text,
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    });

    // Check table cells in the same row for horizontal overlap
    document.querySelectorAll('.admin-table tbody tr').forEach((row, rowIdx) => {
      const cells = [...row.querySelectorAll('td, th')].filter(el => {
        const st = getComputedStyle(el);
        return st.display !== 'none' && el.getBoundingClientRect().width > 0;
      });
      for (let i = 0; i < cells.length; i++) {
        const cellRect = cells[i].getBoundingClientRect();
        // Check if text/child inside cell overflows outside cell bounds into neighbor
        const range = document.createRange();
        const children = [...cells[i].querySelectorAll('button, span, strong, a')];
        for (const child of children) {
          const cr = child.getBoundingClientRect();
          if (cr.width === 0 || cr.height === 0) continue;
          if (cr.right > cellRect.right + 2 && getComputedStyle(cells[i]).overflowX === 'visible') {
            issues.push({
              type: 'cell_content_spill',
              section: sectionName,
              viewport: viewportLabel,
              row: rowIdx,
              text: (child.textContent || '').trim().slice(0, 40),
              spillPx: Math.round(cr.right - cellRect.right),
            });
          }
        }
        range.detach?.();

        if (i + 1 < cells.length) {
          const nextRect = cells[i + 1].getBoundingClientRect();
          // Only compare cells on the same horizontal band (not stacked cards)
          const sameRowBand = Math.abs(cellRect.top - nextRect.top) < Math.min(cellRect.height, nextRect.height) * 0.5;
          if (sameRowBand && cellRect.right > nextRect.left + 2) {
            issues.push({
              type: 'cell_overlap',
              section: sectionName,
              viewport: viewportLabel,
              row: rowIdx,
              overlapPx: Math.round(cellRect.right - nextRect.left),
            });
          }
        }
      }
    });

    // Check list/feed items (activity, recent events, settings rows) for child overlaps
    document.querySelectorAll('.admin-settings-row, .admin-feed-item, .admin-event-item').forEach((row, idx) => {
      const kids = [...row.children].filter(el => el.getBoundingClientRect().width > 0);
      for (let i = 0; i < kids.length - 1; i++) {
        const a = kids[i].getBoundingClientRect();
        const b = kids[i + 1].getBoundingClientRect();
        const sameBand = a.bottom > b.top + 2 && b.bottom > a.top + 2;
        if (sameBand && a.right > b.left + 2) {
          issues.push({
            type: 'row_item_overlap',
            section: sectionName,
            viewport: viewportLabel,
            row: idx,
            overlapPx: Math.round(a.right - b.left),
          });
        }
      }
    });

    return issues;
  }, { sectionName, viewportLabel });
}

async function navigateSection(page, label) {
  const mobileToggle = page.locator('.admin-topbar .admin-mobile-toggle');
  if (await mobileToggle.isVisible()) {
    await mobileToggle.click();
    await page.waitForTimeout(220);
  }
  await page.locator('.admin-nav-item', { hasText: label }).first().click();
  await page.waitForTimeout(180);
}

async function main() {
  await mkdir(outDir, { recursive: true });
  const apiPort = 14391;
  const studioPort = 15291;
  const apiServer = await startApiServer(apiPort);
  const viteProc = startStudioVite(studioPort, apiPort);
  const allIssues = [];
  const summary = {
    stage,
    viewports: [],
    csvVerified: false,
    modalsVerified: false,
    interactiveMetricsVerified: false,
    perf: { overviewApiRequests: 0, navLatencyMs: {} },
    issues: [],
  };

  try {
    await waitForHttp(`http://127.0.0.1:${studioPort}`);
    const browser = await chromium.launch({ headless: true });
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'es-PE' });
    const page = await context.newPage();
    page.on('request', req => {
      if (req.url().includes('/api/v1/studio/admin/overview')) {
        summary.perf.overviewApiRequests += 1;
      }
    });

    await page.goto(`http://127.0.0.1:${studioPort}`, { waitUntil: 'networkidle' });
    await page.fill('input[name="email"]', ADMIN_EMAIL);
    await page.fill('input[name="password"]', ADMIN_PASSWORD);
    await page.click('form button.primary');
    await page.waitForSelector('.admin-shell', { timeout: 20_000 });
    await page.waitForTimeout(300);

    const sections = [
      { id: 'overview', label: 'Resumen global', captureAll: true },
      { id: 'audit', label: 'Auditoría', captureAll: true },
      { id: 'settings', label: 'Configuración', captureAll: true },
      { id: 'organizations', label: 'Organizaciones', captureAll: false },
      { id: 'studioAccounts', label: 'Cuentas Studio', captureAll: false },
      { id: 'accessAccounts', label: 'Cuentas Access', captureAll: false },
      { id: 'buyers', label: 'Compradores', captureAll: false },
      { id: 'invitations', label: 'Invitaciones', captureAll: false },
    ];

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(200);
      const vpRecord = { viewport: `${vp.width}x${vp.height}`, issues: 0 };

      for (const sec of sections) {
        await navigateSection(page, sec.label);
        const issues = await auditLayout(page, sec.id, vp.label);
        vpRecord.issues += issues.length;
        allIssues.push(...issues);

        if (sec.captureAll || vp.width === 390 || vp.width === 1440) {
          await page.screenshot({
            path: join(outDir, `${sec.id}-${vp.label}.png`),
            fullPage: true,
          });
        }
      }
      summary.viewports.push(vpRecord);
    }

    // Test interactive metric drawer + filter-preserving navigation + detail modal + CSV export at 1440px
    await page.setViewportSize({ width: 1440, height: 900 });
    await navigateSection(page, 'Resumen global');
    const orgKpi = page.locator('.admin-kpi-card', { hasText: 'Organizaciones' }).first();
    if (await orgKpi.isVisible()) {
      await orgKpi.click();
      await page.waitForSelector('.admin-metric-drawer', { timeout: 5000 });
      await page.screenshot({ path: join(outDir, 'metric-drawer-1440.png') });
      await page.locator('.admin-metric-filter-btn', { hasText: 'Suspendidas' }).click();
      await page.locator('.admin-metric-cta').click();
      await page.waitForTimeout(180);
      const selectedStatus = await page.locator('select[aria-label="Filtrar organizaciones por estado"]').inputValue();
      if (selectedStatus === 'suspended') {
        summary.interactiveMetricsVerified = true;
      }
    }

    const tAudit = Date.now();
    await navigateSection(page, 'Auditoría');
    await page.waitForSelector('.admin-table', { timeout: 5000 });
    summary.perf.navLatencyMs.audit = Date.now() - tAudit;
    const tSettings = Date.now();
    await navigateSection(page, 'Configuración');
    await page.waitForSelector('.admin-settings-list', { timeout: 5000 });
    summary.perf.navLatencyMs.settings = Date.now() - tSettings;
    await navigateSection(page, 'Auditoría');

    const firstDetailBtn = page.locator('.admin-detail-link').first();
    if (await firstDetailBtn.isVisible()) {
      await firstDetailBtn.click();
      await page.waitForSelector('dialog.admin-detail[open]', { timeout: 5000 });
      if (stage === 'despues') {
        await page.screenshot({ path: join(outDir, 'audit-detail-modal-1440.png') });
      }
      await page.keyboard.press('Escape');
      summary.modalsVerified = true;
    }

    const csvBtn = page.locator('button', { hasText: /Exportar CSV/i });
    if (await csvBtn.isVisible()) {
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        csvBtn.click(),
      ]);
      const suggested = download.suggestedFilename();
      if (suggested.endsWith('.csv')) summary.csvVerified = true;
    }

    await browser.close();
  } finally {
    viteProc.kill();
    apiServer.close();
  }

  summary.issues = allIssues;
  await writeFile(join(outDir, 'report.json'), JSON.stringify(summary, null, 2), 'utf8');
  console.log(JSON.stringify(summary, null, 2));

  if (strictMode && allIssues.length > 0) {
    console.error(`FALLO: Se detectaron ${allIssues.length} incidencias visuales/layout en modo estricto.`);
    process.exit(1);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
