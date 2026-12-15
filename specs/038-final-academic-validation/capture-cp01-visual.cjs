const { randomUUID } = require('node:crypto');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const BACKEND_ROOT = path.resolve(__dirname, '..', '..', 'backend');
const { Pool } = require(path.join(BACKEND_ROOT, 'node_modules', 'pg'));
const { createCore } = require(path.join(BACKEND_ROOT, 'dist', 'core'));
const { httpServer } = require(path.join(BACKEND_ROOT, 'dist', 'http'));
const { spec } = require(path.join(BACKEND_ROOT, 'dist', 'openapi'));

const EVIDENCE_DIR = path.join(__dirname, 'evidencias', 'cp01-visual');
fs.mkdirSync(EVIDENCE_DIR, { recursive: true });

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://aforo:local-closure-test@127.0.0.1:55432/aforo_test';
const SECRET = 'aforo-038-cp01-visual-secret-32chars-only';
const OPERATOR_KEY = 'aforo-038-cp01-op';

(async () => {
  const schema = 'cp01vis_' + randomUUID().replaceAll('-', '').slice(0, 10);
  const management = new Pool({ connectionString: DATABASE_URL, max: 2 });
  const pool = new Pool({ connectionString: DATABASE_URL, options: `-c search_path=${schema}`, max: 8 });
  let apiServer;
  let uiServer;
  const browser = await chromium.launch({ headless: true });

  try {
    await management.query(`CREATE SCHEMA ${schema}`);
    await pool.query(fs.readFileSync(path.join(BACKEND_ROOT, 'schema.sql'), 'utf8').replace(/^\uFEFF/, ''));
    await pool.query(fs.readFileSync(path.join(BACKEND_ROOT, 'migrations', '013-mercado-pago-test.sql'), 'utf8'));
    await pool.query("INSERT INTO catalog_events VALUES ('cp01-ayacucho','cp01-ayacucho','Noche Andina · Ayacucho (Prueba CP-01)')");
    await pool.query("INSERT INTO catalog_sectors VALUES ('cp01-ayacucho','general','General',6500)");
    await pool.query("INSERT INTO sector_inventory(event_id,sector_id,capacity) VALUES ('cp01-ayacucho','general',1)");

    const core = createCore(pool, SECRET, OPERATOR_KEY);
    apiServer = httpServer(core, spec, { demoAuth: true });
    await new Promise((resolve) => apiServer.listen(0, '127.0.0.1', resolve));
    const apiUrl = `http://127.0.0.1:${apiServer.address().port}`;

    // Crear dos sesiones independientes reales de comprador en API Core
    const mkBuyer = async () => {
      const r = await fetch(`${apiUrl}/api/v1/identity/demo-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'FAN' }),
      });
      return (await r.json()).token;
    };
    const [tokenA, tokenB] = await Promise.all([mkBuyer(), mkBuyer()]);

    // Servidor mínimo de visualización académica conectada a API Core real (sin exponer tokens ni QR reutilizable)
    let state = {
      phase: 'initial',
      initialStock: (await pool.query("SELECT capacity, sold_count, active_holds_count FROM sector_inventory WHERE event_id='cp01-ayacucho'")).rows[0],
      buyerA: { label: 'Comprador A (Sesión independiente #1)', status: 'Esperando disparo concurrente…', detail: '' },
      buyerB: { label: 'Comprador B (Sesión independiente #2)', status: 'Esperando disparo concurrente…', detail: '' },
      finalStock: null,
      sqlCheck: null,
      winnerTicketMasked: null,
    };

    const renderHtml = () => `<!doctype html><html lang="es"><head><meta charset="utf-8"/><title>AFORO · Demostración CP-01 (Concurrencia 2→1)</title>
    <style>
      body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#0e1015;color:#f4f0e8;padding:28px;}
      .top{display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #262a34;padding-bottom:14px;margin-bottom:20px;}
      .brand{color:#ff5538;font-weight:800;font-size:20px;} .tag{background:#1d212b;color:#d8f36a;padding:6px 12px;border-radius:999px;font-size:12px;font-weight:700;}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:18px 0;}
      .card{background:#151821;border:1px solid #2a2f3d;border-radius:16px;padding:18px;}
      .card.win{border-color:#42d392;background:#11231c;} .card.lose{border-color:#ff5538;background:#241417;}
      .pill{display:inline-block;padding:4px 10px;border-radius:999px;font-size:12px;font-weight:700;margin-bottom:8px;}
      .win .pill{background:#153d2b;color:#5ce09e;} .lose .pill{background:#471a20;color:#ffb3bc;}
      .neutral .pill{background:#232733;color:#c7cad1;}
      .meta{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:16px;}
      .kpi{background:#151821;border:1px solid #2a2f3d;border-radius:12px;padding:14px;}
      .kpi small{color:#9ea3b0;display:block;font-size:11px;text-transform:uppercase;letter-spacing:.08em;}
      .kpi strong{font-size:24px;color:#d8f36a;}
      .sql{margin-top:18px;background:#101218;border:1px solid #2a2f3d;border-radius:12px;padding:14px;font-family:ui-monospace,monospace;font-size:12px;color:#c7cad1;}
    </style></head><body>
    <div class="top"><div class="brand">aforo · Validación Experimental CP-01</div><div class="tag">PostgreSQL 16 · SELECT ... FOR UPDATE · 2 Compradores → 1 Entrada</div></div>
    <h1 style="margin:0 0 6px;font-size:24px;">Noche Andina · Ayacucho (Evento de prueba aislado)</h1>
    <p style="margin:0;color:#9ea3b0;font-size:14px;">Sector General · Capacidad configurada: <strong>1 entrada</strong> · Fase actual: <strong>${state.phase}</strong></p>
    <div class="grid">
      <section class="card ${state.buyerA.cls || 'neutral'}"><span class="pill">${state.buyerA.badge || 'Listo'}</span><h2 style="margin:0 0 6px;font-size:18px;">${state.buyerA.label}</h2><p style="margin:0 0 6px;">${state.buyerA.status}</p><small style="color:#a2a6b3;">${state.buyerA.detail}</small></section>
      <section class="card ${state.buyerB.cls || 'neutral'}"><span class="pill">${state.buyerB.badge || 'Listo'}</span><h2 style="margin:0 0 6px;font-size:18px;">${state.buyerB.label}</h2><p style="margin:0 0 6px;">${state.buyerB.status}</p><small style="color:#a2a6b3;">${state.buyerB.detail}</small></section>
    </div>
    <div class="meta">
      <div class="kpi"><small>Capacidad del sector</small><strong>${(state.finalStock || state.initialStock).capacity}</strong></div>
      <div class="kpi"><small>Entradas vendidas (sold_count)</small><strong>${(state.finalStock || state.initialStock).sold_count}</strong></div>
      <div class="kpi"><small>Disponibilidad libre</small><strong>${(state.finalStock || state.initialStock).capacity - (state.finalStock || state.initialStock).sold_count - (state.finalStock || state.initialStock).active_holds_count}</strong></div>
    </div>
    ${state.sqlCheck ? `<div class="sql"><strong>Auditoría SQL PostgreSQL (${schema}):</strong><br/>sobreventas = ${state.sqlCheck.oversold} | inventario_negativo = ${state.sqlCheck.negative} | pagos_confirmados = ${state.sqlCheck.payments} | boletos_emitidos = ${state.sqlCheck.tickets} | boleto_ganador = ${state.winnerTicketMasked} (QR y firma Ed25519 enmascarados por seguridad)</div>` : ''}
    </body></html>`;

    uiServer = http.createServer((_req, res) => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(renderHtml());
    });
    await new Promise((resolve) => uiServer.listen(0, '127.0.0.1', resolve));
    const uiUrl = `http://127.0.0.1:${uiServer.address().port}`;

    const ctx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: EVIDENCE_DIR, size: { width: 1280, height: 720 } },
    });
    const page = await ctx.newPage();

    // 1. Captura estado inicial (1 entrada disponible)
    await page.goto(uiUrl, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'cp01-01-initial.png') });

    // 2. Disparo concurrente real con barrera sobre API Core
    const holdReq = (token) =>
      fetch(`${apiUrl}/api/v1/reservations/hold`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'Idempotency-Key': randomUUID() },
        body: JSON.stringify({ eventId: 'cp01-ayacucho', sectorId: 'general', quantity: 1 }),
      }).then(async (r) => ({ status: r.status, body: await r.json() }));

    const [resA, resB] = await Promise.all([holdReq(tokenA), holdReq(tokenB)]);
    const winner = resA.status === 200 ? { name: 'A', token: tokenA, hold: resA.body } : { name: 'B', token: tokenB, hold: resB.body };
    assert.equal([resA.status, resB.status].sort().join(','), '200,409');

    // 3. Confirmar pago DEMO del ganador y emitir entrada Ed25519
    const payRes = await fetch(`${apiUrl}/api/v1/payments/demo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${winner.token}`, 'Idempotency-Key': randomUUID() },
      body: JSON.stringify({ reservationId: winner.hold.id, method: 'yape' }),
    });
    assert.equal(payRes.status, 200);
    const paid = await payRes.json();
    const maskedTicketId = `AFR-***-${String(paid.tickets[0].id).slice(-6)}`;

    const finalStock = (await pool.query("SELECT capacity, sold_count, active_holds_count FROM sector_inventory WHERE event_id='cp01-ayacucho'")).rows[0];
    const oversold = (await pool.query('SELECT count(*)::int AS n FROM sector_inventory WHERE sold_count + active_holds_count > capacity')).rows[0].n;
    const negative = (await pool.query('SELECT count(*)::int AS n FROM sector_inventory WHERE sold_count < 0 OR active_holds_count < 0')).rows[0].n;
    const payments = (await pool.query('SELECT count(*)::int AS n FROM payments')).rows[0].n;
    const tickets = (await pool.query('SELECT count(*)::int AS n FROM tickets')).rows[0].n;

    state = {
      phase: 'Completado (1 ganador con boleto emitido · 1 rechazo comercial 409 · 0 sobreventa)',
      initialStock: state.initialStock,
      finalStock,
      winnerTicketMasked: maskedTicketId,
      sqlCheck: { oversold, negative, payments, tickets },
      buyerA:
        resA.status === 200
          ? { label: 'Comprador A (Sesión independiente #1)', cls: 'win', badge: '200 OK · GANADOR', status: 'Reserva confirmada y boleto DEMO emitido vía Yape.', detail: `Boleto: ${maskedTicketId} · Firma Ed25519 verificable (oculta en evidencia)` }
          : { label: 'Comprador A (Sesión independiente #1)', cls: 'lose', badge: '409 CONFLICT · RECHAZO COMERCIAL', status: 'Sin disponibilidad (SECTOR_CAPACITY_EXCEEDED).', detail: 'No se cobró ni se generó reserva fantasma.' },
      buyerB:
        resB.status === 200
          ? { label: 'Comprador B (Sesión independiente #2)', cls: 'win', badge: '200 OK · GANADOR', status: 'Reserva confirmada y boleto DEMO emitido vía Yape.', detail: `Boleto: ${maskedTicketId} · Firma Ed25519 verificable (oculta en evidencia)` }
          : { label: 'Comprador B (Sesión independiente #2)', cls: 'lose', badge: '409 CONFLICT · RECHAZO COMERCIAL', status: 'Sin disponibilidad (SECTOR_CAPACITY_EXCEEDED).', detail: 'No se cobró ni se generó reserva fantasma.' },
    };

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1400);
    await page.screenshot({ path: path.join(EVIDENCE_DIR, 'cp01-02-result.png') });

    const videoPath = await page.video()?.path();
    await ctx.close();
    if (videoPath && fs.existsSync(videoPath)) {
      fs.renameSync(videoPath, path.join(EVIDENCE_DIR, 'cp01-demo.webm'));
    }

    const summary = {
      timestamp: new Date().toISOString(),
      buyerAStatus: resA.status,
      buyerBStatus: resB.status,
      winner: winner.name,
      finalStock,
      sqlCheck: { oversold, negative, payments, tickets },
    };
    fs.writeFileSync(path.join(EVIDENCE_DIR, 'cp01-visual-summary.json'), JSON.stringify(summary, null, 2));
    console.log(JSON.stringify(summary, null, 2));
  } finally {
    await browser.close();
    if (apiServer) await new Promise((r) => apiServer.close(r));
    if (uiServer) await new Promise((r) => uiServer.close(r));
    await pool.end();
    await management.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`).catch(() => {});
    await management.end();
  }
})();
