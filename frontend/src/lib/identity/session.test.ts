import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canOperateAsBuyer, type Profile } from './session';

const fanUnverified: Profile = { id: 'u1', name: 'Fan', email: 'fan@example.test', role: 'FAN', verified: false };
const fanVerified: Profile = { ...fanUnverified, verified: true };
const opUnverified: Profile = { id: 'u2', name: 'Op', email: 'op@example.test', role: 'GATE_OPERATOR', verified: false };

test('modo académico comprador: por defecto exige correo verificado', () => {
  assert.equal(canOperateAsBuyer(fanUnverified, false), false);
  assert.equal(canOperateAsBuyer(fanVerified, false), true);
  assert.equal(canOperateAsBuyer(null, true), false);
});

test('modo académico comprador: habilita solo rol FAN sin verificar y rechaza roles privilegiados', () => {
  assert.equal(canOperateAsBuyer(fanUnverified, true), true);
  assert.equal(canOperateAsBuyer(opUnverified, true), false);
});
