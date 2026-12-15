import { test } from 'node:test';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import { contrast, covers, events, filterEvents, initialExperience, moveSection, readableInk, safeColor } from '../src/model.ts';
import { qrModules, qrPath, qrSize, quietZone, specimenText } from '../src/ticket.ts';

test('la agenda filtra por ciudad, género y fecha sin mutar los datos', () => {
  assert.equal(filterEvents('Ayacucho', 'Cultural')[0].id, 'tierra-viva');
  assert.deepEqual(filterEvents('Lima', 'Electrónica', '2027-02-21'), []);
  assert.equal(new Set(events.map(event => event.id)).size, events.length);
});

test('los presets recorren tres direcciones y resuelven únicamente portadas locales', () => {
  const configs = events.slice(0, 3).map(initialExperience);
  assert.equal(new Set(configs.map(config => config.template)).size, 3);
  for (const config of configs) {
    assert.equal(config.schemaVersion, 1);
    assert.ok(covers.includes(config.media.cover));
    assert.equal(new Set(config.composition.sectionOrder).size, 4);
  }
});

test('el motor selecciona tinta AA y descarta valores que no son colores hexadecimales', () => {
  for (const background of ['#777777', '#000000', '#ffffff', '#141419', '#f3ead8']) {
    assert.ok(contrast(background, readableInk(background)) >= 4.5);
  }
  assert.equal(safeColor('red', '#101114'), '#101114');
});

test('la reordenación conserva las secciones e ignora límites', () => {
  const order = ['story', 'venue', 'tickets'];
  assert.deepEqual(moveSection(order, 1, -1), ['venue', 'story', 'tickets']);
  assert.deepEqual(moveSection(order, 0, -1), order);
  assert.deepEqual(order, ['story', 'venue', 'tickets']);
});

test('jsQR decodifica la muestra inmutable con quiet zone de cuatro módulos', () => {
  assert.equal(quietZone, 4);
  assert.ok(qrPath.startsWith('M4,4'));
  const scale = 6, side = qrSize * scale;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      if (qrModules[Math.floor(y / scale) - quietZone]?.[Math.floor(x / scale) - quietZone]) {
        pixels.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3);
      }
    }
  }
  assert.equal(jsQR(pixels, side, side)?.data, specimenText);
});
