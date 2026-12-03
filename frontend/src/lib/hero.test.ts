import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EVENTS, type AforoEvent } from '../data/events';
import { getHeroPalette, selectFeaturedEvent } from './hero';

const now = new Date('2026-10-20T18:00:00-05:00');
const featured = EVENTS.find((event) => event.featured)!;
const variant = (patch: Partial<AforoEvent>): AforoEvent => ({ ...featured, ...patch });

test('Hero: utiliza el destacado vigente del catálogo, no el primer evento ordinario', () => {
  const ordinary = EVENTS.find((event) => !event.featured)!;
  assert.equal(selectFeaturedEvent([ordinary, ...EVENTS], now), featured);
  assert.equal(selectFeaturedEvent([...EVENTS].reverse(), now), featured);
});

test('Hero: orden cronológico y desempate por identidad, independientes del orden del arreglo', () => {
  const early = variant({ id: 'a', slug: 'early', startsAt: '2026-11-01T20:00:00-05:00' });
  const same = variant({ id: 'b', slug: 'same', startsAt: early.startsAt });
  const later = variant({ id: 'c', slug: 'later', startsAt: '2026-12-01T20:00:00-05:00' });
  for (const list of [[later, same, early], [early, later, same], [same, early, later]]) {
    assert.equal(selectFeaturedEvent(list, now), early);
  }
});

test('Hero: sin destacados válidos vuelve al modo institucional', () => {
  assert.equal(selectFeaturedEvent([], now), undefined);
  assert.equal(selectFeaturedEvent(EVENTS.map((event) => ({ ...event, featured: false })), now), undefined);
  assert.equal(selectFeaturedEvent(EVENTS, new Date('2035-01-01')), undefined);
});

test('Hero: aplica fin explícito y duración efectiva existente de seis horas', () => {
  // Fixture temporal explícito: esta prueba no depende de la fecha del catálogo.
  const single = variant({ startsAt: '2026-11-14T20:00:00-05:00', endsAt: undefined });
  const during = new Date('2026-11-14T23:00:00-05:00');
  assert.equal(selectFeaturedEvent([single], during), single);
  assert.equal(selectFeaturedEvent([single], new Date('2026-11-15T04:00:00-05:00')), undefined);
  const multi = { ...single, endsAt: '2026-11-16T23:00:00-05:00' };
  assert.equal(selectFeaturedEvent([multi], new Date('2026-11-16T20:00:00-05:00')), multi);
});

test('Hero: excluye fechas inválidas y fines incoherentes sin romper Inicio', () => {
  const bad = [variant({ startsAt: 'invalid' }), variant({ endsAt: 'invalid' }), variant({ endsAt: '2026-10-01T12:00:00-05:00' })];
  assert.equal(selectFeaturedEvent(bad, now), undefined);
  assert.equal(selectFeaturedEvent(EVENTS, new Date('invalid')), undefined);
});

test('Hero: respeta el catálogo congelado sin ordenar ni modificar la entrada', () => {
  const input = Object.freeze([Object.freeze(EVENTS[0]!), Object.freeze(featured)]);
  assert.equal(selectFeaturedEvent(input, now), featured);
  assert.equal(input[0], EVENTS[0]);
});

function luminance(hex: string): number {
  const [r, g, b] = hex.slice(1).match(/../g)!.map((part) => {
    const channel = parseInt(part, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

test('Hero: paleta por evento con contraste de botón y secundario verificado', () => {
  for (const slug of [featured.slug, 'unknown', undefined]) {
    const palette = getHeroPalette(slug);
    for (const background of [palette.accent, palette.secondary]) {
      const a = luminance(background), b = luminance(palette.onAccent);
      assert.ok((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) >= 4.5);
    }
    // Cota conservadora de fondo bajo la copia: blanco tras overlay negro al 85 %.
    assert.ok((luminance(palette.secondary) + 0.05) / (luminance('#343537') + 0.05) >= 4.5);
  }
  assert.notEqual(getHeroPalette(featured.slug).ambient, getHeroPalette().ambient);
});
