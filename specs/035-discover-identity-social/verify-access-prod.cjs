const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { writeFileSync, mkdirSync } = require('node:fs');
const { resolve } = require('node:path');

function client(origin) {
  let cookie = '';
  return async (path, body, expectedStatus = 200, idempotencyKey) => {
    const res = await fetch(origin + '/api/v1' + path, {
      method: body === undefined ? 'GET' : 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
      headers: {
        Origin: origin,
        ...(cookie ? { Cookie: cookie } : {}),
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch { /* non-json */ }
    if (expectedStatus !== null) {
      assert.equal(res.status, expectedStatus, `${origin}${path} esperaba ${expectedStatus}, obtuvo ${res.status} (${data?.error?.code ?? text.slice(0, 80)})`);
    }
    for (const line of res.headers.getSetCookie()) {
      if (line.startsWith('aforo_session=')) cookie = line.split(';')[0];
    }
    return { status: res.status, data };
  };
}

async function main() {
  const opEmail = process.env.AFORO_OPERATOR_EMAIL;
  const opPass = process.env.AFORO_OPERATOR_PASSWORD;
  const buyerEmail = process.env.AFORO_BUYER_EMAIL;
  const buyerPass = process.env.AFORO_BUYER_PASSWORD;
  assert(opEmail && opPass && buyerEmail && buyerPass, 'Faltan credenciales académicas en variables de proceso.');

  const access = client('https://access.aforo.tech');
  const web = client('https://aforo.tech');

  // 1. Login operador en access.aforo.tech y lectura de asignaciones
  await access('/identity/login', { email: opEmail, password: opPass });
  const { data: assignments } = await access('/gate/assignments');
  assert(Array.isArray(assignments) && assignments.length > 0, 'El operador académico no tiene asignaciones activas.');

  // 2. Login comprador en aforo.tech y consulta de catálogo publicado + Wallet
  await web('/identity/login', { email: buyerEmail, password: buyerPass });
  const { data: published } = await web('/catalog/published');
  const { data: wallet } = await web('/tickets/mine');

  // Buscar una asignación cuyo evento publicado tenga disponibilidad o un boleto existente en Wallet
  let chosenAssignment = null;
  let ticketToken = null;
  let ticketSource = 'existing-wallet';
  let firstAdmitted = null;
  let duplicateAdmitted = null;

  for (const a of assignments) {
    const pub = published.find((e) => e.id === 'studio-' + a.eventId || e.id === a.eventId);
    if (!pub) continue;
    const sector = pub.sectors.find((s) => s.id === a.sectorId && s.available > 0);
    if (sector) {
      // Intentar comprar 1 boleto fresco simulado para verificar admitted:true -> admitted:false
      const quoteRes = await web('/reservations/quote', { eventId: pub.id, sectorId: sector.id, quantity: 1 }, null);
      if (quoteRes.status === 200) {
        const holdRes = await web(
          '/reservations/hold',
          { eventId: pub.id, sectorId: sector.id, quantity: 1, expectedUnitCents: quoteRes.data.unitCents },
          null,
          randomUUID(),
        );
        if (holdRes.status === 200) {
          const payRes = await web(
            '/payments/demo',
            { reservationId: holdRes.data.id, method: 'card' },
            200,
            randomUUID(),
          );
          if (payRes.data?.tickets?.[0]?.token) {
            chosenAssignment = a;
            ticketToken = payRes.data.tickets[0].token;
            ticketSource = 'fresh-demo-purchase';
            break;
          }
        }
      }
    }
  }

  // Si el comprador ya alcanzó cuota de 4 en los eventos asignados, usar un boleto de su Wallet de ese evento
  if (!ticketToken) {
    for (const a of assignments) {
      const pubId = 'studio-' + a.eventId;
      const existing = wallet.find((t) => (t.eventId === pubId || t.eventId === a.eventId) && t.sectorId === a.sectorId);
      if (existing) {
        chosenAssignment = a;
        ticketToken = existing.token;
        ticketSource = 'existing-wallet-ticket';
        break;
      }
    }
  }

  assert(chosenAssignment && ticketToken, 'No se pudo obtener un boleto válido correspondiente a una asignación del operador.');

  // 3. Validar QR en access.aforo.tech (primer escaneo) y segundo escaneo (duplicado)
  const attempt1 = randomUUID();
  const scan1 = await access('/gate/scan', { assignmentId: chosenAssignment.id, attemptId: attempt1, token: ticketToken });
  firstAdmitted = scan1.data.admitted;

  // Idempotencia: repetir mismo attemptId conserva exactamente el mismo resultado
  const scan1Repeat = await access('/gate/scan', { assignmentId: chosenAssignment.id, attemptId: attempt1, token: ticketToken });
  const idempotentMatch = scan1Repeat.data.admitted === firstAdmitted;

  // Rechazo de ingreso duplicado con nuevo attemptId
  const scan2 = await access('/gate/scan', { assignmentId: chosenAssignment.id, attemptId: randomUUID(), token: ticketToken });
  duplicateAdmitted = scan2.data.admitted;

  // Rechazo de QR arbitrario / malformado (422)
  const invalidQr = await access('/gate/scan', { assignmentId: chosenAssignment.id, attemptId: randomUUID(), token: 'https://yape.com.pe/fake-qr' }, 422);

  // Historial del puesto
  const historyRes = await access('/gate/history', { assignmentId: chosenAssignment.id });

  await access('/identity/logout', {});
  await web('/identity/logout', {});

  const report = {
    timestamp: new Date().toISOString(),
    origin: 'https://access.aforo.tech',
    assignmentsCount: assignments.length,
    gate: chosenAssignment.gate,
    sectorId: chosenAssignment.sectorId,
    ticketSource,
    firstAdmitted,
    idempotentMatch,
    duplicateAdmitted,
    invalidQrStatus: invalidQr.status,
    invalidQrCode: invalidQr.data?.error?.code,
    historyTotalAdmitted: historyRes.data?.admitted,
  };

  const outDir = resolve(__dirname, 'evidencias/publicado');
  mkdirSync(outDir, { recursive: true });
  writeFileSync(resolve(outDir, 'access-prod-report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));

  assert.equal(idempotentMatch, true, 'La idempotencia de attemptId falló.');
  assert.equal(duplicateAdmitted, false, 'El segundo escaneo duplicado debió ser rechazado (admitted: false).');
  if (ticketSource === 'fresh-demo-purchase') {
    assert.equal(firstAdmitted, true, 'El primer escaneo de un boleto nuevo debió ser admitido (admitted: true).');
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
