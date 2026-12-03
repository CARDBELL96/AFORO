import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import {
  describeAuditEntry,
  filterAccountsBySegment,
  paginate,
  verificationStatusLabel,
} from '../src/pages/admin-helpers.ts';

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
