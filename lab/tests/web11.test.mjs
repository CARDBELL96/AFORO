import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import jsQR from 'jsqr';
import { REGION_PANORAMAS } from '../src/web11/data/region-media.ts';
import {
  FEATURED_TERRITORY_IDS,
  partitionTerritorialDirectory,
} from '../src/web11/data/territorial-directory.ts';
import {
  buildWeb11Catalog,
  eventMeta,
  getAllCatalogCities,
  getEventsForTerritoryUnit,
  getFeaturedCarouselEvents,
  getHeroShowcaseEvents,
  getTerritoryUnitSummaries,
  getTrendingEvents,
  TERRITORY_QUOTAS,
} from '../src/web11/data/web11-catalog.ts';
import { PERU_GEO_PROVENANCE, PERU_REGIONS_GEO } from '../src/web11/data/peru-regions-geo.ts';
import { PERU_PROVINCES_GEO } from '../src/web11/data/peru-provinces-geo.ts';
import {
  getCityCenter,
  resolveReferentialVenueCoords,
  verifiedDirectionsUrl,
} from '../src/web11/data/peru-city-coords.ts';
import { ALL_EXPERIENCE_IDENTITIES, getExperienceTheme } from '../src/web11/lib/experience-themes.ts';
import { resolveCoordinatesInPeru } from '../src/web11/lib/geolocation.ts';
import { isGoogleMapsConfigured } from '../src/web11/lib/google-maps-adapter.ts';
import { coreEnabled, coreRequest, identityEnabled } from '../src/web11/lib/commerce/core-client.ts';
import { qrGeometry } from '../src/web11/lib/commerce/qr.ts';

test('AFORO Web 1.3 conserva los 20 eventos base y suma 400 eventos nacionales = 420 con IDs y slugs únicos', () => {
  const all = buildWeb11Catalog();
  assert.equal(all.length, 420);
  assert.equal(new Set(all.map((e) => e.id)).size, 420);
  assert.equal(new Set(all.map((e) => e.slug)).size, 420);
  assert.equal(TERRITORY_QUOTAS.length, 26);
  assert.equal(TERRITORY_QUOTAS.reduce((acc, q) => acc + q.count, 0), 400);
  assert.ok(TERRITORY_QUOTAS.every((q) => q.count >= 6));
});

test('CircularCarousel destacado resuelve 10 eventos navegables con los afiches locales de /media/claude/', () => {
  const all = buildWeb11Catalog();
  const featured = getFeaturedCarouselEvents(all);
  assert.equal(featured.length, 10);
  assert.ok(featured.every((e) => e.image.photo.startsWith('/media/claude/')));
});

test('Hero cinematográfico resuelve 10 conciertos panorámicos sin duplicar la selección del carrusel', () => {
  const all = buildWeb11Catalog();
  const hero = getHeroShowcaseEvents(all);
  assert.equal(hero.length, 10);
  const heroSlugs = new Set(hero.map((e) => e.slug));
  const trendingNational = getTrendingEvents(all, 'national', '');
  const trendingAyacucho = getTrendingEvents(all, 'local', 'Ayacucho');
  assert.equal(trendingNational.length, 10);
  assert.ok(trendingAyacucho.length >= 6 && trendingAyacucho.length <= 10);
  assert.ok(trendingNational.every((e) => !heroSlugs.has(e.slug)), 'Carrusel nacional no debe duplicar el hero');
  assert.ok(trendingAyacucho.every((e) => !heroSlugs.has(e.slug)), 'Carrusel local no debe duplicar el hero');
});

test('Mapa SVG de Perú en relieve incluye las 26 geometrías verificadas y corrige UBIGEO de Lima Provincias', () => {
  assert.equal(PERU_GEO_PROVENANCE.unitsCount, 26);
  assert.equal(PERU_REGIONS_GEO.length, 26);
  const limaProv = PERU_REGIONS_GEO.find((r) => r.id === 'lima-prov');
  assert.ok(limaProv, 'Debe existir Lima Provincias');
  assert.notEqual(limaProv.code, '1508', 'Lima Provincias NO debe usar 1508 (código de Huaura)');
  assert.equal(limaProv.code, 'LP-15');
  assert.equal(limaProv.provinces.length, 9, 'Lima Provincias debe listar sus 9 provincias verificadas');

  const all = buildWeb11Catalog();
  const allCities = getAllCatalogCities(all);
  assert.ok(allCities.length >= 40, `Inventario real de ciudades debe cubrir todas las ciudades del catálogo (${allCities.length})`);

  const geoUnits = new Set(PERU_REGIONS_GEO.map((r) => r.unit));
  for (const quota of TERRITORY_QUOTAS) {
    assert.ok(geoUnits.has(quota.unit), `Falta geometría verificada para ${quota.unit}`);
    const match = getEventsForTerritoryUnit(all, quota.unit);
    assert.ok(match.length >= 6, `Territorio ${quota.unit} debe tener >= 6 eventos DEMO, tuvo ${match.length}`);
  }
  assert.ok(PERU_PROVINCES_GEO.length >= 195, `Debe incluir todas las provincias verificadas del INEI (${PERU_PROVINCES_GEO.length})`);
  assert.ok(PERU_PROVINCES_GEO.some((p) => p.unit === 'Ayacucho' && p.name === 'Huamanga'));
  assert.ok(PERU_PROVINCES_GEO.some((p) => p.unit === 'Loreto' && p.name === 'Maynas'));
});

test('Geolocalización offline resuelve Ayacucho, Lima, Loreto, fuera del Perú y baja precisión sin inventar ciudades', () => {
  // Ayacucho (Huamanga)
  const aya = resolveCoordinatesInPeru(-13.1631, -74.2236, 150);
  assert.equal(aya.status, 'resolved_city');
  assert.equal(aya.unit, 'Ayacucho');
  assert.equal(aya.city, 'Ayacucho');

  // Lima Metropolitana (Miraflores / Centro)
  const lima = resolveCoordinatesInPeru(-12.0464, -77.0428, 120);
  assert.equal(lima.status, 'resolved_city');
  assert.equal(lima.unit, 'Lima Metropolitana');
  assert.equal(lima.city, 'Lima');

  // Loreto (Iquitos / Maynas)
  const lor = resolveCoordinatesInPeru(-3.7491, -73.2538, 180);
  assert.equal(lor.status, 'resolved_city');
  assert.equal(lor.unit, 'Loreto');
  assert.equal(lor.city, 'Iquitos');

  // Fuera del Perú (Madrid, España)
  const out = resolveCoordinatesInPeru(40.4168, -3.7038, 100);
  assert.equal(out.status, 'outside_peru');
  assert.equal(out.unit, undefined);

  // Precisión baja dentro del Perú -> no inventa ciudad, pide confirmación manual
  const lowAcc = resolveCoordinatesInPeru(-13.1631, -74.2236, 75000);
  assert.equal(lowAcc.status, 'imprecise_department');
  assert.equal(lowAcc.unit, 'Ayacucho');
  assert.equal(lowAcc.requiresManualCity, true);
});

test('Las 6 identidades visuales declarativas están definidas y se resuelven sin errores', () => {
  assert.equal(ALL_EXPERIENCE_IDENTITIES.length, 6);
  const all = buildWeb11Catalog();
  const resolved = new Set(all.map((e) => getExperienceTheme(e).identity));
  for (const id of ['underground', 'electro', 'raiz', 'indie', 'jazz', 'urbano']) {
    assert.ok(resolved.has(id), `Falta identidad ${id}`);
  }
});

test('AFORO Web 1.3 bloquea cualquier comunicación mutadora o productiva hacia API Core', async () => {
  assert.equal(coreEnabled, false);
  assert.equal(identityEnabled, false);
  await assert.rejects(() => coreRequest('/reservations'), /LAB_ISOLATED|aislado/i);
});

test('El QR de las entradas DEMO de AFORO Web 1.3 se decodifica fielmente con jsQR', () => {
  const token = 'AFORO-WEB13-DEMO-TICKET-2026';
  const g = qrGeometry(token);
  const scale = 4;
  const dim = g.size * scale;
  const rgba = new Uint8ClampedArray(dim * dim * 4);
  for (let y = 0; y < dim; y++) {
    for (let x = 0; x < dim; x++) {
      const dark = g.dark(Math.floor(x / scale), Math.floor(y / scale));
      const v = dark ? 0 : 255;
      const idx = (y * dim + x) * 4;
      rgba[idx] = v;
      rgba[idx + 1] = v;
      rgba[idx + 2] = v;
      rgba[idx + 3] = 255;
    }
  }
  const decoded = jsQR(rgba, dim, dim);
  assert.equal(decoded?.data, token);
});


test('Web 1.5 distingue 25 divisiones oficiales (24 dptos + Callao) de 26 unidades internas y elimina UBIGEO por defecto de Lima', () => {
  const all = buildWeb11Catalog();
  const units = getTerritoryUnitSummaries(all);
  assert.equal(units.length, 26, 'Debe haber exactamente 26 unidades internas AFORO');
  const officialDepartments = new Set(units.map((u) => u.department));
  assert.equal(officialDepartments.size, 25, 'Debe haber exactamente 25 divisiones oficiales (24 departamentos + Callao)');
  assert.equal(units.reduce((s, u) => s + u.count, 0), 420, 'La suma real de eventos de las 26 unidades debe ser exactamente 420');

  for (const ev of all) {
    const meta = eventMeta(ev.id);
    assert.ok(meta, `Falta metadato territorial para ${ev.id}`);
    assert.match(meta.ubigeo, /^\d{6}$/, `UBIGEO inválido en ${ev.id}: ${meta.ubigeo}`);
    assert.ok(meta.province.length > 0, `Falta provincia en ${ev.id}`);
    if (meta.department !== 'Lima') {
      assert.notEqual(meta.ubigeo, '150101', `Evento fuera de Lima (${ev.city}) no debe heredar UBIGEO 150101 de Lima`);
    }
  }
  // Verificar casos históricos que antes heredaban Lima o nombre de ciudad como departamento
  const trujilloBase = all.find((e) => e.id === 'demo-f2-grupo-5-fiesta-nortena');
  assert.equal(eventMeta(trujilloBase.id)?.department, 'La Libertad');
  assert.equal(eventMeta(trujilloBase.id)?.ubigeo, '130101');
  const iquitosBase = all.find((e) => e.id === 'demo-f2-los-mirlos-psicodelia-amazonica');
  assert.equal(eventMeta(iquitosBase.id)?.department, 'Loreto');
  assert.equal(eventMeta(iquitosBase.id)?.province, 'Maynas');
  assert.equal(eventMeta(iquitosBase.id)?.ubigeo, '160101');
});

test('Web 1.5 CircularCarousel nunca duplica eventos ni rellena territorios con menos de 10 elegibles', () => {
  const all = buildWeb11Catalog();
  for (const quota of TERRITORY_QUOTAS) {
    const list = getTrendingEvents(all, 'local', quota.unit);
    assert.ok(list.length <= 10, `${quota.unit} no debe exceder 10 eventos`);
    assert.equal(new Set(list.map((e) => e.id)).size, list.length, `${quota.unit} no debe duplicar eventos`);
  }
  const mdd = getTrendingEvents(all, 'local', 'Madre de Dios');
  assert.equal(mdd.length, 6, 'Madre de Dios tiene 6 eventos elegibles y no debe rellenarse artificialmente hasta 10');
  const nat = getTrendingEvents(all, 'national', '');
  assert.equal(nat.length, 10);
  assert.equal(new Set(nat.map((e) => e.image.photo)).size, 10, 'Selección nacional debe mostrar 10 afiches distintos');
});

test('Web 1.5 adaptador cartográfico no expone claves ni inventa direcciones exactas para recintos DEMO', () => {
  assert.equal(isGoogleMapsConfigured(), false, 'Sin variables VITE_GOOGLE_MAPS_*, el adaptador debe mantenerse inactivo');
  const aya = getCityCenter('Ayacucho');
  assert.ok(aya && aya.ubigeo === '050101');
  const pin = resolveReferentialVenueCoords('Ayacucho', 'Ayacucho', 'Plaza de los Arcos · Huamanga');
  assert.ok(pin);
  assert.equal(pin.verifiedStreet, false);
  assert.equal(
    verifiedDirectionsUrl({ lat: pin.lat, lng: pin.lng, verifiedStreet: false }),
    null,
    'No debe generar enlace de indicaciones para coordenadas DEMO no verificadas',
  );
  const okDir = verifiedDirectionsUrl({ lat: -13.1631, lng: -74.2236, verifiedStreet: true });
  assert.ok(okDir && okDir.startsWith('https://www.google.com/maps/dir/?'));
});


test('Web 1.6 asigna 26 fotografías panorámicas territoriales únicas y existentes en disco (sin reutilizar entre regiones)', () => {
  const seen = new Set();
  for (const quota of TERRITORY_QUOTAS) {
    const media = REGION_PANORAMAS[quota.id];
    assert.ok(media, `Falta panorámica territorial para ${quota.id}`);
    assert.ok(!seen.has(media.src), `Imagen duplicada entre regiones: ${media.src} (${quota.id})`);
    seen.add(media.src);
    const diskUrl = new URL(`../public/${media.src.replace(/^\//, '')}`, import.meta.url);
    assert.ok(fs.existsSync(diskUrl), `Archivo de imagen ausente en disco: ${diskUrl.pathname}`);
    assert.ok(fs.statSync(diskUrl).size > 20_000, `Archivo de imagen demasiado pequeño: ${diskUrl.pathname}`);
  }
  assert.equal(seen.size, 26, 'Debe haber exactamente 26 panorámicas distintas');
});

test('Web 1.6 elimina Wheel del selector público y migra preferencias persistidas a Cylinder sin errores', () => {
  const src = fs.readFileSync(new URL('../src/web11/components/FeaturedCarouselSection.tsx', import.meta.url), 'utf8');
  assert.ok(!src.includes("id: 'wheel'"), 'Wheel no debe aparecer en PUBLIC_CAROUSEL_PRESETS');
  assert.ok(src.includes("id: 'cylinder'") && src.includes("id: 'orbit'") && src.includes("id: 'panorama'"));
  assert.ok(src.includes('normalizeCarouselPreset'), 'Debe existir migración explícita normalizeCarouselPreset');
});

test('Web 1.6.1 particiona el directorio unificado en 6 destacados + 20 restantes = 26 sin duplicar territorios', () => {
  const all = buildWeb11Catalog();
  const units = getTerritoryUnitSummaries(all);
  const { featured, remaining } = partitionTerritorialDirectory(units);

  assert.equal(FEATURED_TERRITORY_IDS.length, 6);
  assert.equal(featured.length, 6, 'Debe haber exactamente 6 destinos destacados');
  assert.equal(remaining.length, 20, 'Debe haber exactamente 20 territorios restantes');

  const combined = [...featured, ...remaining];
  assert.equal(combined.length, 26, 'El directorio unificado debe cubrir las 26 unidades exactas');
  assert.equal(new Set(combined.map((e) => e.unitId)).size, 26, 'No debe haber ningún unitId duplicado');
  assert.equal(new Set(combined.map((e) => e.territoryUnit)).size, 26, 'No debe haber ninguna unidad comercial duplicada');
  assert.equal(new Set(combined.map((e) => e.image)).size, 26, 'Debe conservar las 26 fotografías panorámicas únicas');
  assert.equal(combined.reduce((sum, e) => sum + e.eventCount, 0), 420, 'La suma de eventos debe ser exactamente 420');

  // Resolución de ciudades destacadas vs departamentos/unidades comerciales
  const remainingIds = new Set(remaining.map((e) => e.unitId));
  for (const id of ['ayacucho', 'lima-metro', 'cusco', 'arequipa', 'la-libertad', 'loreto']) {
    assert.ok(!remainingIds.has(id), `La unidad destacada ${id} no debe duplicarse en los territorios restantes`);
  }
  assert.ok(remainingIds.has('lima-prov'), 'Lima Provincias (lima-prov) debe conservarse como unidad distinta de Lima Metropolitana');

  // Priorización por globalCity sin duplicados
  const withTrujillo = partitionTerritorialDirectory(units, 'Trujillo');
  assert.equal(withTrujillo.featured[0]?.unitId, 'la-libertad');
  assert.equal(new Set([...withTrujillo.featured, ...withTrujillo.remaining].map((e) => e.unitId)).size, 26);

  const withPiura = partitionTerritorialDirectory(units, 'Piura');
  assert.equal(withPiura.featured.length, 6);
  assert.equal(withPiura.remaining.length, 20);
  assert.equal(new Set([...withPiura.featured, ...withPiura.remaining].map((e) => e.unitId)).size, 26);

  // Sin variante compacta ni sección independiente en el código de componentes
  const stripSrc = fs.readFileSync(new URL('../src/web11/components/TerritorialPanoramaStrip.tsx', import.meta.url), 'utf8');
  const dirSrc = fs.readFileSync(new URL('../src/web11/components/CityStripsSection.tsx', import.meta.url), 'utf8');
  assert.ok(!stripSrc.includes('compact'), 'TerritorialPanoramaStrip no debe tener variante compacta');
  assert.ok(!dirSrc.includes('Explorar todos los'), 'No debe existir el encabezado independiente anterior');
  assert.ok(dirSrc.includes('Descubre más destinos del Perú'));
  assert.ok(dirSrc.includes('Mostrar menos destinos'));
});
