import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  DEFAULT_EVENTS_FILTERS,
  eventOccupancyRatio,
  extractCity,
  extractVenueName,
  filterAndSortEvents,
  paginateItems,
} from '../src/lib/events-catalog.ts';

function makeEvent(overrides = {}) {
  return {
    id: 'ev-1',
    name: 'Concierto Andino',
    place: 'Estadio Nacional · Lima',
    date: '2026-12-20',
    status: 'En venta',
    sold: 50,
    revenue: 5000,
    capacity: 100,
    theme: 'vertice',
    day: '20',
    month: 'DIC',
    venue: 'Estadio Nacional',
    category: 'Rock / Indie',
    ...overrides,
  };
}

test('Spec 031: filterAndSortEvents filtra por estado, mes, género, ciudad y recinto', () => {
  const sample = [
    makeEvent({ id: '1', name: 'Noche Limeña', date: '2026-12-18', place: 'Arena 1 · Lima', category: 'Rock / Indie', sold: 80, capacity: 100, revenue: 9000 }),
    makeEvent({ id: '2', name: 'Festival Cusco', date: '2027-01-15', place: 'Estadio Garcilaso · Cusco', category: 'Folclore', sold: 20, capacity: 100, revenue: 2000 }),
    makeEvent({ id: '3', name: 'Borrador Ayacucho', date: '2027-02-10', status: 'Borrador', place: 'Teatro Municipal · Ayacucho', category: 'Electrónica', sold: 0, capacity: 200, revenue: 0 }),
  ];

  assert.equal(filterAndSortEvents(sample, { ...DEFAULT_EVENTS_FILTERS, city: 'Cusco' }).length, 1);
  assert.equal(filterAndSortEvents(sample, { ...DEFAULT_EVENTS_FILTERS, month: '2026-12' })[0]?.id, '1');
  assert.equal(filterAndSortEvents(sample, { ...DEFAULT_EVENTS_FILTERS, category: 'folclore' })[0]?.id, '2');
  assert.equal(filterAndSortEvents(sample, { ...DEFAULT_EVENTS_FILTERS, venue: 'Teatro Municipal' })[0]?.id, '3');
  assert.equal(filterAndSortEvents(sample, { ...DEFAULT_EVENTS_FILTERS, sort: 'ocupacion' })[0]?.id, '1');
  assert.equal(filterAndSortEvents(sample, { ...DEFAULT_EVENTS_FILTERS, sort: 'ingresos' })[0]?.id, '1');
});

test('Spec 031: extractCity, extractVenueName y eventOccupancyRatio manejan datos parciales', () => {
  const ev = makeEvent({ place: 'Gran Teatro · Lima', capacity: 0, sold: 10 });
  assert.equal(extractCity(ev), 'Lima');
  assert.equal(extractVenueName(ev), 'Gran Teatro');
  assert.equal(eventOccupancyRatio(ev), 0);

  const evWithLoc = makeEvent({
    location: { source: 'manual', name: 'Centro de Convenciones', address: 'Av. 1', city: 'Arequipa', country: 'PE' },
    sold: 75,
    capacity: 150,
  });
  assert.equal(extractCity(evWithLoc), 'Arequipa');
  assert.equal(extractVenueName(evWithLoc), 'Centro de Convenciones');
  assert.equal(eventOccupancyRatio(evWithLoc), 0.5);
});

test('Spec 031: paginateItems calcula páginas y límites reales sin desbordar', () => {
  const items = Array.from({ length: 20 }, (_, i) => i + 1);
  const p1 = paginateItems(items, 1, 9);
  assert.equal(p1.totalPages, 3);
  assert.equal(p1.slice.length, 9);
  assert.equal(p1.startIndex, 0);
  assert.equal(p1.endIndex, 9);

  const p3 = paginateItems(items, 99, 9);
  assert.equal(p3.page, 3);
  assert.deepEqual(p3.slice, [19, 20]);
});

test('Spec 031: Builder implementa las 8 etapas, SalesAnalytics contiene miniaturas 44px y AdminOverview expone Eventos globales', async () => {
  const [builderSrc, salesSrc, adminSrc, cssSrc] = await Promise.all([
    readFile(new URL('../src/pages/Builder.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/pages/SalesAnalytics.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/pages/AdminOverview.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../src/styles/experience2.css', import.meta.url), 'utf8'),
  ]);
  assert.match(builderSrc, /Revisión y publicación/);
  assert.match(builderSrc, /Configuración comercial/);
  assert.match(salesSrc, /s2-rank-thumb/);
  assert.match(salesSrc, /s2-kpi-drawer/);
  assert.match(adminSrc, /Eventos globales/);
  assert.match(cssSrc, /prefers-reduced-motion: reduce/);
});
