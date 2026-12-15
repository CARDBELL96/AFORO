import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { EVENTS, GENRES } from './events';
import { INITIAL_DEMO_TICKETS, EDITORIAL_CATEGORIES, PERU_CITY_SCENES } from './editorial';
import { DEFAULT_FILTERS, filterEvents, minPrice, upcoming } from '../lib/filters';
import { selectFeaturedEvent } from '../lib/hero';
import { resolveLines } from '../lib/cart';

const now = new Date('2026-11-20T12:00:00-05:00');
const root = path.resolve(import.meta.dirname, '../../../..');
const matrix = fs.readFileSync(path.join(root, 'specs/003-demo-catalog-visual-refinement/catalog-matrix.md'), 'utf8');
const approved = matrix.split('\n').filter((line) => /^\|\d+\|/.test(line)).map((line) => line.split('|').map((part) => part.trim()));

test('F2: exactamente las veinte propuestas aprobadas, sin sustituciones ni identidades repetidas', () => {
  assert.equal(EVENTS.length, 20);
  assert.equal(approved.length, 20);
  assert.deepEqual(EVENTS.map((e) => e.title), approved.map((row) => row[2]));
  for (const field of ['id', 'slug', 'code'] as const) assert.equal(new Set(EVENTS.map((e) => e[field])).size, 20);
  assert.ok(EVENTS.every((e) => e.id.startsWith('demo-f2-')));
});

test('F2: veinte vigentes y accesibles, ciudades, fechas y precios coinciden con la matriz', () => {
  assert.equal(upcoming(EVENTS, now).length, 20);
  assert.equal(filterEvents(EVENTS, DEFAULT_FILTERS, now).length, 20);
  EVENTS.forEach((e, i) => {
    const row = approved[i]!;
    assert.equal(e.city, row[4]);
    const [day, month, year] = row[5]!.split('/');
    assert.ok(e.startsAt.startsWith(`${year}-${month}-${day}`));
    assert.equal(minPrice(e), Number(row[6]));
    assert.equal(minPrice(e), Math.min(...e.tiers.map((t) => t.price)));
    assert.ok(new Date(e.startsAt).getTime() > now.getTime());
  });
  for (const city of ['Lima', 'Arequipa', 'Cusco', 'Ayacucho', 'Trujillo', 'Huancayo']) assert.ok(EVENTS.some((e) => e.city === city));
});

test('F2: datos completos, sectores y disponibilidad sin contradicciones', () => {
  for (const e of EVENTS) {
    assert.ok(GENRES.some((g) => g.id === e.genre));
    assert.ok(e.artist && e.kicker && e.description.length && e.lineup.length && e.tiers.length && e.image.alt);
    assert.ok(e.description.join(' ').includes('Evento ficticio; sin venta oficial'));
    assert.ok(e.venue.includes('DEMO') && e.address.includes('ficticia') && e.saleLabel.includes('DEMO'));
    assert.equal(new Set(e.tiers.map((t) => t.id)).size, e.tiers.length);
    for (const tier of e.tiers) {
      assert.ok(Number.isFinite(tier.price) && tier.price >= 0);
      assert.ok(tier.remaining >= 0 && tier.remaining <= 100);
      assert.equal(tier.status === 'sold_out', tier.remaining === 0);
      if (tier.status === 'few') assert.ok(tier.remaining <= 10);
    }
  }
});

test('F2: filtros por búsqueda, género, ciudad y limpieza cubren el catálogo real', () => {
  for (const e of EVENTS) {
    assert.ok(filterEvents(EVENTS, { ...DEFAULT_FILTERS, q: e.artist, city: e.city, genre: e.genre }, now).some((r) => r.id === e.id));
    assert.equal(EVENTS.find((r) => r.slug === e.slug), e);
  }
  assert.equal(filterEvents(EVENTS, { ...DEFAULT_FILTERS, q: 'zzzzzz' }, now).length, 0);
  assert.equal(filterEvents(EVENTS, DEFAULT_FILTERS, now).length, 20);
});

test('F2: TOP estable con selección F1, tres destacados y transición temporal', () => {
  assert.equal(selectFeaturedEvent(EVENTS, now)?.artist, 'The 1975');
  assert.equal(selectFeaturedEvent([...EVENTS].reverse(), now)?.artist, 'The 1975');
  assert.deepEqual(EVENTS.filter((e) => e.featured).map((e) => e.artist), ['The 1975', 'Coldplay', 'RÜFÜS DU SOL']);
  assert.equal(selectFeaturedEvent(EVENTS, new Date('2026-12-20T12:00:00-05:00'))?.artist, 'Coldplay');
  assert.equal(selectFeaturedEvent(EVENTS, new Date('2030-01-01')), undefined);
});

test('F2: veinte composiciones originales, cuarenta variantes locales trazables e intactas', () => {
  const publicDir = path.join(root, 'apps/web/public');
  const manifest = JSON.parse(fs.readFileSync(path.join(publicDir, 'img/events/resource-manifest.json'), 'utf8')) as { eventId: string; file: string; sha256: string; bytes: number; width: number; height: number; motif: string }[];
  assert.equal(manifest.length, 40);
  assert.equal(new Set(manifest.map((m) => m.sha256)).size, 40);
  assert.equal(new Set(manifest.map((m) => m.motif)).size, 20);
  for (const e of EVENTS) {
    assert.notEqual(e.image.photo, e.image.poster);
    for (const url of [e.image.photo, e.image.poster]) {
      assert.ok(url.startsWith('/img/events/') && !url.includes('..'));
      const file = fs.readFileSync(path.join(publicDir, url));
      const entry = manifest.find((m) => `/img/events/${m.file}` === url)!;
      assert.ok(entry && entry.eventId === e.id);
      assert.equal(crypto.createHash('sha256').update(file).digest('hex'), entry.sha256);
      assert.equal(file.length, entry.bytes);
      assert.ok(file.length < 10_000, 'SVG editorial compacto, sin raster incrustado');
      assert.ok(file.toString().includes('SIN VENTA OFICIAL'));
      assert.ok(!/<image|href=|url\(/i.test(file.toString()), 'sin imágenes o recursos externos');
    }
  }
});

test('F2: semillas y recursos editoriales corresponden a nuevas identidades; carrito antiguo no se reasigna', () => {
  for (const ticket of INITIAL_DEMO_TICKETS) {
    const e = EVENTS.find((r) => r.id === ticket.eventId)!;
    assert.ok(e);
    assert.equal(ticket.eventSlug, e.slug);
    assert.equal(ticket.eventTitle, e.title);
    assert.equal(ticket.artist, e.artist);
    assert.ok(e.tiers.some((t) => t.price === ticket.pricePaid));
  }
  for (const item of [...EDITORIAL_CATEGORIES, ...PERU_CITY_SCENES]) assert.ok(EVENTS.some((e) => e.image.photo === item.image.photo));
  const old = [{ eventId: 'ev-002', tierId: 'gral', qty: 2 }];
  assert.deepEqual(resolveLines(old, EVENTS), []);
  assert.deepEqual(old, [{ eventId: 'ev-002', tierId: 'gral', qty: 2 }]);
  for (const e of EVENTS) assert.equal(resolveLines([{ eventId: e.id, tierId: e.tiers[0]!.id, qty: 1 }], EVENTS).length, 1);
});
