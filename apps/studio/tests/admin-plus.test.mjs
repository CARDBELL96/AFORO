import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildAuditCsv,
  computeAdminHealthIndicators,
  describeAuditEntry,
  filterAccountsBySegment,
  paginate,
  verificationStatusLabel,
} from '../src/pages/admin-helpers.ts';
import { PrivateSessionCache } from '../src/lib/admin-cache.ts';

const accounts = [
  { id: 'u1', name: 'Admin Global', email: 'admin@aforo.pe', suspended: false, verified: true, admin: true, roles: ['ORGANIZER'] },
  { id: 'u2', name: 'Org Uno', email: 'org@aforo.pe', suspended: false, verified: false, administrativelyActivated: true, mustChangePassword: true, admin: false, roles: ['ORGANIZER'] },
  { id: 'u3', name: 'Op Uno', email: 'op@aforo.pe', suspended: false, verified: true, admin: false, roles: ['GATE_OPERATOR'] },
  { id: 'u4', name: 'Fan Uno', email: 'fan@ejemplo.pe', suspended: false, verified: false, admin: false, roles: [] },
];

const orgs = [
  { id: 'o1', name: 'Productora Sur', suspended: false, owners: ['u1'] },
];

test('Admin Plus separa correctamente cuentas Studio, Access y Compradores', () => {
  assert.deepEqual(filterAccountsBySegment(accounts, 'studio').map(a => a.id), ['u1', 'u2']);
  assert.deepEqual(filterAccountsBySegment(accounts, 'access').map(a => a.id), ['u3']);
  assert.deepEqual(filterAccountsBySegment(accounts, 'buyers').map(a => a.id), ['u4']);
});

test('Admin Plus traduce auditoría técnica a lenguaje comprensible sin exponer UUIDs principales', () => {
  const entry = describeAuditEntry(
    { id: 'a1', actor: 'u1', action: 'createManagedAccount:ORGANIZER:o1', target: 'u2', at: '2026-12-02T22:00:00Z' },
    accounts,
    orgs,
  );
  assert.equal(entry.category, 'Cuentas');
  assert.match(entry.label, /Organizador Studio/);
  assert.match(entry.label, /Productora Sur/);
  assert.match(entry.actorLabel, /Admin Global/);
  assert.match(entry.targetLabel, /Org Uno/);
});

test('Admin Plus distingue correo verificado de activación administrativa sin verificar', () => {
  assert.equal(verificationStatusLabel(accounts[0]).text, 'Correo verificado');
  assert.equal(verificationStatusLabel(accounts[1]).text, 'Activada adm. (sin verificar)');
  assert.equal(verificationStatusLabel(accounts[3]).text, 'Sin verificar');
});

test('paginate mantiene límites seguros en tablas administrativas', () => {
  const page1 = paginate([1, 2, 3, 4, 5], 1, 2);
  assert.deepEqual(page1.rows, [1, 2]);
  assert.equal(page1.totalPages, 3);
  const clamped = paginate([1, 2, 3], 99, 2);
  assert.equal(clamped.page, 2);
  assert.deepEqual(clamped.rows, [3]);
});

test('AdminOverview usa el layout administrativo independiente con AccountMenu unificado y 8 secciones', () => {
  const src = fs.readFileSync(new URL('../src/pages/AdminOverview.tsx', import.meta.url), 'utf8');
  assert.ok(src.includes('admin-shell'));
  assert.ok(src.includes('AccountMenu'));
  for (const label of [
    'Resumen global',
    'Organizaciones',
    'Cuentas Studio',
    'Cuentas Access',
    'Compradores',
    'Invitaciones',
    'Auditoría',
    'Configuración',
  ]) {
    assert.ok(src.includes(label), `Falta sección ${label}`);
  }
});

test('buildAuditCsv genera CSV UTF-8 con BOM y neutraliza fórmulas potencialmente peligrosas', () => {
  const csv = buildAuditCsv([
    {
      id: 'aud-1',
      category: 'Seguridad',
      label: '=HYPERLINK("http://evil")',
      actorLabel: 'Admin "Global"',
      targetLabel: '+org@example.com',
      at: '2026-12-11T18:00:00.000Z',
    },
  ]);
  assert.ok(csv.startsWith('\uFEFF'), 'Debe incluir BOM UTF-8');
  assert.ok(csv.includes('"\'=HYPERLINK(""http://evil"")"'), 'Debe neutralizar prefijo = y escapar comillas');
  assert.ok(csv.includes('"\'+org@example.com"'), 'Debe neutralizar prefijo +');
  assert.ok(csv.includes('"Admin ""Global"""'), 'Debe escapar comillas internas');
});

test('computeAdminHealthIndicators deriva indicadores reales sin inventar métricas', () => {
  const indicators = computeAdminHealthIndicators(
    [
      ...accounts,
      { id: 'u5', name: 'Comprador Suspendido', email: 's@aforo.pe', suspended: true, verified: true, admin: false, roles: [] },
    ],
    [
      ...orgs,
      { id: 'o2', name: 'Org Pausada', suspended: true, owners: ['u1'] },
    ],
  );
  assert.equal(indicators.buyersTotal, 2);
  assert.equal(indicators.buyersVerified, 1);
  assert.equal(indicators.unassignedOperators, 1);
  assert.equal(indicators.pendingPasswordAccounts, 1);
  assert.equal(indicators.suspendedAccounts, 1);
  assert.equal(indicators.suspendedOrganizations, 1);
});

test('PrivateSessionCache aísla sesiones, deduplica solicitudes, soporta cancelación e invalida al cerrar sesión', async () => {
  const cache = new PrivateSessionCache(500);
  let calls = 0;
  const loader = async () => {
    calls += 1;
    await new Promise(r => setTimeout(r, 15));
    return { count: calls };
  };

  // Deduplicación de peticiones concurrentes en la misma sesión
  const [a, b] = await Promise.all([
    cache.read('admin1@aforo.pe:admin-plus', loader),
    cache.read('admin1@aforo.pe:admin-plus', loader),
  ]);
  assert.equal(calls, 1);
  assert.equal(a.data.count, 1);
  assert.equal(b.data.count, 1);

  // Acierto en caché privada para la misma sesión
  const hit = await cache.read('admin1@aforo.pe:admin-plus', loader);
  assert.equal(hit.fromCache, true);
  assert.equal(calls, 1);

  // Aislamiento estricto para otra sesión distinta
  const other = await cache.read('admin2@aforo.pe:admin-plus', loader);
  assert.equal(other.fromCache, false);
  assert.equal(calls, 2);

  // Invalidación explícita tras mutación
  cache.invalidate('admin1@aforo.pe:admin-plus');
  const refreshed = await cache.read('admin1@aforo.pe:admin-plus', loader);
  assert.equal(refreshed.fromCache, false);
  assert.equal(calls, 3);

  // Cancelación vía AbortSignal
  const ac = new AbortController();
  ac.abort();
  await assert.rejects(
    () => cache.read('admin3@aforo.pe:admin-plus', loader, { signal: ac.signal }),
    /AbortError|cancelada/i,
  );

  // Limpieza total al cerrar sesión
  cache.clear();
  assert.equal(cache.size(), 0);
});

test('Spec Kit 030 elimina nombres hardcodeados como Astrid y conserva barra de progreso global', () => {
  const dataSrc = fs.readFileSync(new URL('../src/data.ts', import.meta.url), 'utf8');
  const dashSrc = fs.readFileSync(new URL('../src/pages/Dashboard.tsx', import.meta.url), 'utf8');
  const coreSrc = fs.readFileSync(new URL('../src/CoreWorkspace.tsx', import.meta.url), 'utf8');
  const adminSrc = fs.readFileSync(new URL('../src/pages/AdminOverview.tsx', import.meta.url), 'utf8');
  assert.ok(!/Astrid/i.test(dataSrc), 'data.ts no debe contener nombres hardcodeados como Astrid');
  assert.ok(!/Astrid/i.test(dashSrc), 'Dashboard.tsx no debe contener nombres hardcodeados como Astrid');
  assert.ok(coreSrc.includes('StudioProgressBar'), 'CoreWorkspace debe usar StudioProgressBar');
  assert.ok(coreSrc.includes('studio-hub-org-card'), 'CoreWorkspace debe renderizar el hub de organizaciones');
  assert.ok(!coreSrc.includes('org.id.slice(0,8)'), 'CoreWorkspace no debe mostrar UUIDs técnicos en tarjetas');
  assert.ok(adminSrc.includes('documentNumberMasked'), 'AdminOverview debe consumir el documento enmascarado');
});
