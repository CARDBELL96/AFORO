import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  EMPTY_PAYMENT_DRAFT,
  formatCardExpiry,
  formatCardNumber,
  hasValidationErrors,
  validateSimulatedPayment,
} from './simulated-payment';

const refNow = new Date('2026-12-02T12:00:00-05:00');

test('pago simulado tarjeta: acepta 16 dígitos ficticios sin Luhn, titular, MM/AA vigente y CVV de 3 dígitos', () => {
  const errors = validateSimulatedPayment({
    ...EMPTY_PAYMENT_DRAFT,
    method: 'card',
    cardNumber: '1111 2222 3333 4444', // intencionalmente no pasa Luhn
    cardHolder: 'María López',
    cardExpiry: '12/28',
    cardCvv: '123',
  }, refNow);
  assert.equal(hasValidationErrors(errors), false);
});

test('pago simulado tarjeta: rechaza dígitos incompletos, fecha vencida o CVV distinto de 3 dígitos', () => {
  const errors = validateSimulatedPayment({
    ...EMPTY_PAYMENT_DRAFT,
    method: 'card',
    cardNumber: '1234 5678',
    cardHolder: '',
    cardExpiry: '11/26',
    cardCvv: '12',
  }, refNow);
  assert.ok(errors.cardNumber);
  assert.ok(errors.cardHolder);
  assert.ok(errors.cardExpiry);
  assert.ok(errors.cardCvv);
});

test('pago simulado Yape y Plin: acepta 9 dígitos de celular y 6 de código, y rechaza cantidades incorrectas', () => {
  for (const method of ['yape', 'plin'] as const) {
    const ok = validateSimulatedPayment({
      ...EMPTY_PAYMENT_DRAFT,
      method,
      walletPhone: '987654321',
      walletCode: '654321',
    }, refNow);
    assert.equal(hasValidationErrors(ok), false);

    const bad = validateSimulatedPayment({
      ...EMPTY_PAYMENT_DRAFT,
      method,
      walletPhone: '98765',
      walletCode: '1234',
    }, refNow);
    assert.ok(bad.walletPhone);
    assert.ok(bad.walletCode);
  }
});

test('formateadores de tarjeta y vencimiento limpian caracteres no numéricos', () => {
  assert.equal(formatCardNumber('4111a2222b3333c444499'), '4111 2222 3333 4444');
  assert.equal(formatCardExpiry('0829'), '08/29');
});
