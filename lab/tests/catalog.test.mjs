import { test } from 'node:test';
import assert from 'node:assert/strict';
import { catalog, discoveryCatalog, emptyFilters, generateCatalog, normalize, searchCatalog, suggestions, territories, weekendRange } from '../src/catalog.ts';
import { cityReferenceUbigeo } from '../src/city-ubigeo.ts';

test('la búsqueda incluye los 20 eventos base y los 400 sintéticos con identificadores únicos', () => {
  assert.equal(discoveryCatalog.length, 420);
  assert.equal(new Set(discoveryCatalog.map(event => event.id)).size, 420);
  const [base] = searchCatalog({ ...emptyFilters, query: 'Coldplay Colors Experience' });
  assert.equal(base.city, 'Lima');
  assert.equal(base.distance, null);
  assert.deepEqual(searchCatalog({ ...emptyFilters, query: 'Coldplay Colors Experience', distance: '20' }), []);
});

test('cada ciudad tiene un UBIGEO distrital de referencia de seis dígitos', () => {
  const cities = territories.flatMap(([, ...places]) => [...places]);
  assert.equal(Object.keys(cityReferenceUbigeo).length, cities.length);
  assert.ok(cities.every(city => /^\d{6}$/.test(cityReferenceUbigeo[city] ?? '')));
  assert.equal(cityReferenceUbigeo['Tingo María'], '100601');
});

test('400 registros deterministas cubren 24 departamentos y Callao, con IDs y fotos acotados', () => {
  assert.equal(catalog.length, 400);
  assert.equal(new Set(catalog.map(event => event.id)).size, 400);
  assert.equal(territories.length, 25);
  assert.equal(new Set(catalog.map(event => event.department)).size, 25);
  assert.equal(new Set(catalog.map(event => event.cover)).size, 6);
  assert.deepEqual(generateCatalog(22), generateCatalog(22));
  assert.notDeepEqual(generateCatalog(22), generateCatalog(23));
});

test('acentos, territorio, fechas, precio y distancia se combinan', () => {
  assert.equal(normalize(' HUÁNUCO  '), 'huanuco');
  assert.deepEqual(searchCatalog({ ...emptyFilters, query: 'Huánuco' }), searchCatalog({ ...emptyFilters, query: 'huanuco' }));
  const sample = catalog[0];
  assert.ok(searchCatalog({ ...emptyFilters, department: sample.department, city: sample.city,
    category: sample.category, genre: sample.genre, price: String(sample.price), distance: String(sample.distance),
    from: sample.day, to: sample.day }).some(event => event.id === sample.id));
  assert.equal(searchCatalog({ ...emptyFilters, query: 'zzzzzz' }).length, 0);
});

test('el autocompletado prioriza prefijos normalizados y limita el menú', () => {
  assert.equal(suggestions('huan')[0], 'Huanta');
  assert.ok(suggestions('electr').includes('Electrónica'));
  assert.ok(suggestions('a').length <= 6);
});

test('el calendario conserva sábado y domingo como el mismo fin de semana', () => {
  const expected = { from: '2026-12-05', to: '2026-12-06' };
  for (const day of ['2026-12-02', '2026-12-05', '2026-12-06']) assert.deepEqual(weekendRange(day), expected);
});
