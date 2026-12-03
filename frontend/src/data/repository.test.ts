import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EVENTS } from './events';
import { publishedEvent } from './repository';

const first = EVENTS[0];
const projected = (overrides: Partial<Parameters<typeof publishedEvent>[0]> = {}) => ({
  id: 'studio-00000000-0000-4000-8000-000000000001', slug: 'studio-00000000-0000-4000-8000-000000000001',
  title: first.title, startsOn: first.startsAt.slice(0, 10), category: first.genre,
  venue: { name: first.venue, city: first.city },
  sectors: first.tiers.filter(tier => tier.status !== 'sold_out').map(tier => ({
    id: tier.id, name: tier.name, priceCents: Math.round(tier.price * 100), capacity: 100, available: 100 })),
  ...overrides,
});

test('cartelera original: conserva ficha editorial, slug e imágenes y adopta el id publicado por Core', () => {
  const event = publishedEvent(projected());
  assert.equal(event.id, 'studio-00000000-0000-4000-8000-000000000001');
  assert.equal(event.slug, first.slug);
  assert.deepEqual(event.image, first.image);
  assert.deepEqual(event.description, first.description);
  assert.equal(event.genre, first.genre);
  assert.match(event.saleLabel, /DEMO/);
});

test('cartelera original: la disponibilidad real de Core gobierna el estado de cada sector', () => {
  const sectors = projected().sectors.map((sector, index) => ({ ...sector, available: index === 0 ? 0 : 5 }));
  const event = publishedEvent(projected({ sectors }));
  assert.equal(event.tiers[0].status, 'sold_out');
  assert.equal(event.tiers[1].status, 'few');
  assert.equal(event.tiers.length, first.tiers.length);
});

test('cartelera original: un sector ausente en Core se muestra agotado', () => {
  const event = publishedEvent(projected({ sectors: [] }));
  assert.ok(event.tiers.every(tier => tier.status === 'sold_out'));
  assert.equal(event.sale, 'agotado');
});

test('eventos nuevos de Studio conservan la proyección genérica', () => {
  const event = publishedEvent(projected({ title: 'Evento nuevo de Studio', category: undefined }));
  assert.equal(event.kicker, 'AFORO');
  assert.equal(event.slug, 'studio-00000000-0000-4000-8000-000000000001');
});
