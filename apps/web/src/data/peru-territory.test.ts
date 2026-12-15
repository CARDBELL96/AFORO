import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EVENTS } from './events';
import { REGION_PANORAMAS } from './region-media';
import {
  getAllCatalogCities,
  getEditorialCarouselEvents,
  getHeroShowcaseEvents,
  getTerritoryUnitSummaries,
  parseEventCoordinates,
  resolveEventTerritory,
  TERRITORY_QUOTAS,
} from './peru-territory';
import { FEATURED_TERRITORY_IDS, partitionTerritorialDirectory } from './territorial-directory';
import { PERU_REGIONS_GEO } from './peru-regions-geo';
import { PERU_PROVINCES_GEO } from './peru-provinces-geo';
import { ALL_EXPERIENCE_IDENTITIES, getExperienceTheme } from '../lib/experience-themes';
import { resolveCoordinatesInPeru } from '../lib/geolocation';
import { isGoogleMapsConfigured } from '../lib/google-maps-adapter';
import { verifiedDirectionsUrl } from './peru-city-coords';
import { matchRoute } from '../router';

test('Web 2.0 conserva los 20 eventos reales sin importar los 400 sintéticos del laboratorio', () => {
  assert.equal(EVENTS.length, 20);
  const hero = getHeroShowcaseEvents(EVENTS);
  assert.equal(hero.length, 10);
  const heroSlugs = new Set(hero.map((e) => e.slug));
  const nationalCarousel = getEditorialCarouselEvents(EVENTS, 'national', '');
  assert.equal(nationalCarousel.length, 10);
  assert.ok(nationalCarousel.every((e) => !heroSlugs.has(e.slug)), 'Selección editorial nacional no repite el Hero');
});

test('Web 2.0 particiona el directorio territorial unificado en 6 destacados + 20 restantes = 26 sin duplicados', () => {
  const units = getTerritoryUnitSummaries(EVENTS);
  assert.equal(units.length, 26);
  assert.equal(new Set(units.map((u) => u.department)).size, 25);
  assert.equal(units.reduce((sum, u) => sum + u.count, 0), EVENTS.length);

  const { featured, remaining } = partitionTerritorialDirectory(units);
  assert.equal(FEATURED_TERRITORY_IDS.length, 6);
  assert.equal(featured.length, 6);
  assert.equal(remaining.length, 20);
  const combined = [...featured, ...remaining];
  assert.equal(new Set(combined.map((e) => e.unitId)).size, 26);
  assert.equal(new Set(combined.map((e) => e.image)).size, 26);
  assert.ok(remaining.some((e) => e.unitId === 'lima-prov'));
  for (const id of ['ayacucho', 'lima-metro', 'cusco', 'arequipa', 'la-libertad', 'loreto']) {
    assert.ok(!remaining.some((e) => e.unitId === id), `${id} no debe duplicarse en remaining`);
  }
});

test('Web 2.0 mantiene las 26 fotografías panorámicas únicas existentes en frontend/public/media/', () => {
  const seen = new Set<string>();
  for (const quota of TERRITORY_QUOTAS) {
    const media = REGION_PANORAMAS[quota.id];
    assert.ok(media, `Falta panorámica para ${quota.id}`);
    assert.ok(!seen.has(media.src), `Panorámica duplicada: ${media.src}`);
    seen.add(media.src);
    const diskUrl = new URL(`../../public/${media.src.replace(/^\//, '')}`, import.meta.url);
    assert.ok(fs.existsSync(diskUrl), `Falta archivo en disco: ${diskUrl.pathname}`);
    assert.ok(fs.statSync(diskUrl).size > 20_000, `Archivo demasiado pequeño: ${diskUrl.pathname}`);
  }
  assert.equal(seen.size, 26);
});

test('Web 2.0 resuelve eventos reales de Studio, coordenadas publicadas y las 6 identidades visuales', () => {
  const studioSample = {
    ...EVENTS[0]!,
    id: 'studio-ev-1',
    slug: 'encuentro-ayacucho-studio',
    city: 'Ayacucho',
    district: '',
    coordinates: '-13.1631,-74.2236',
  };
  const meta = resolveEventTerritory(studioSample);
  assert.equal(meta.unitId, 'ayacucho');
  assert.equal(meta.department, 'Ayacucho');
  assert.equal(meta.province, 'Huamanga');
  assert.deepEqual(parseEventCoordinates(studioSample), { lat: -13.1631, lng: -74.2236 });
  assert.equal(parseEventCoordinates({ ...studioSample, coordinates: 'UBIGEO 050101' }), null);

  assert.equal(ALL_EXPERIENCE_IDENTITIES.length, 6);
  for (const ev of EVENTS) {
    assert.ok(ALL_EXPERIENCE_IDENTITIES.some((t) => t.identity === getExperienceTheme(ev).identity));
  }
  const expectedCities = new Set(EVENTS.map((e) => e.city)).size;
  assert.equal(getAllCatalogCities(EVENTS).length, expectedCities);
});

test('Web 2.0 resuelve ruta /escena-local, geometrías INEI, geolocalización y Google Maps seguro', () => {
  assert.deepEqual(matchRoute('/escena-local'), { name: 'local-scene' });
  assert.equal(PERU_REGIONS_GEO.length, 26);
  assert.ok(PERU_PROVINCES_GEO.length >= 195);
  assert.equal(resolveCoordinatesInPeru(-13.1631, -74.2236, 150).unit, 'Ayacucho');
  assert.equal(resolveCoordinatesInPeru(40.4168, -3.7038, 100).status, 'outside_peru');
  assert.equal(isGoogleMapsConfigured(), false);
  assert.equal(verifiedDirectionsUrl({ lat: -13.1631, lng: -74.2236, verifiedStreet: false }), null);
  assert.ok(verifiedDirectionsUrl({ lat: -13.1631, lng: -74.2236, verifiedStreet: true })?.startsWith('https://www.google.com/maps/dir/'));

  // Verificar ausencia de Wheel y ausencia de variante compacta en componentes productivos
  const carouselSrc = fs.readFileSync(new URL('../components/FeaturedCarouselSection.tsx', import.meta.url), 'utf8');
  assert.ok(!carouselSrc.includes("id: 'wheel'"));
  assert.ok(carouselSrc.includes('normalizeCarouselPreset'));
  const stripSrc = fs.readFileSync(new URL('../components/TerritorialPanoramaStrip.tsx', import.meta.url), 'utf8');
  assert.ok(!stripSrc.includes('compact'));
});
