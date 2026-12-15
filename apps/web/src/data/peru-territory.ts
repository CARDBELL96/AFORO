// Capa territorial oficial del Perú para AFORO Web 2.0 (producción y desarrollo).
// Reutiliza la matriz oficial de 26 unidades (24 departamentos + Callao, con Lima Metropolitana y Lima Provincias)
// SIN importar los 400 eventos sintéticos del laboratorio: opera siempre sobre el catálogo real activo (API Core o DEMO base).

import type { AforoEvent } from './events';

export interface TerritoryCityDef {
  city: string;
  province: string;
  district: string;
  ubigeo: string;
  venue: string;
}

export interface TerritoryQuota {
  id: string;
  ubigeo: string;
  unit: string;
  department: string;
  macro: string;
  cities: readonly TerritoryCityDef[];
}

export const TERRITORY_QUOTAS: readonly TerritoryQuota[] = [
  {
    id: 'lima-metro', ubigeo: '1501', unit: 'Lima Metropolitana', department: 'Lima', macro: 'Costa Centro',
    cities: [
      { city: 'Lima', province: 'Lima', district: 'Barranco', ubigeo: '150104', venue: 'Sótano 1501 · Barranco' },
      { city: 'Lima', province: 'Lima', district: 'Miraflores', ubigeo: '150122', venue: 'Salón Neblina · Malecón' },
      { city: 'Lima', province: 'Lima', district: 'Cercado de Lima', ubigeo: '150101', venue: 'Coliseo Arcoíris · Centro' },
      { city: 'Lima', province: 'Lima', district: 'San Miguel', ubigeo: '150136', venue: 'Explanada Costa Sur' },
      { city: 'Lima', province: 'Lima', district: 'Santiago de Surco', ubigeo: '150140', venue: 'Auditorio del Sur' },
    ],
  },
  {
    id: 'cusco', ubigeo: '08', unit: 'Cusco', department: 'Cusco', macro: 'Sierra Sur',
    cities: [
      { city: 'Cusco', province: 'Cusco', district: 'Cusco', ubigeo: '080101', venue: 'Patio Piedra Viva' },
      { city: 'Cusco', province: 'Cusco', district: 'Wanchaq', ubigeo: '080108', venue: 'Teatro del Valle' },
      { city: 'Urubamba', province: 'Urubamba', district: 'Urubamba', ubigeo: '081301', venue: 'Explanada Sagrada' },
    ],
  },
  {
    id: 'arequipa', ubigeo: '04', unit: 'Arequipa', department: 'Arequipa', macro: 'Sierra/Costa Sur',
    cities: [
      { city: 'Arequipa', province: 'Arequipa', district: 'Arequipa', ubigeo: '040101', venue: 'Claustro del Eco · Sillar' },
      { city: 'Arequipa', province: 'Arequipa', district: 'Yanahuara', ubigeo: '040126', venue: 'Mirador Sonoro' },
      { city: 'Chivay', province: 'Caylloma', district: 'Chivay', ubigeo: '040501', venue: 'Mirador del Cóndor · Colca' },
    ],
  },
  {
    id: 'la-libertad', ubigeo: '13', unit: 'La Libertad', department: 'La Libertad', macro: 'Costa Norte',
    cities: [
      { city: 'Trujillo', province: 'Trujillo', district: 'Trujillo', ubigeo: '130101', venue: 'Teatro Norte Vivo' },
      { city: 'Huanchaco', province: 'Trujillo', district: 'Huanchaco', ubigeo: '130104', venue: 'Playa de las Totoras' },
    ],
  },
  {
    id: 'piura', ubigeo: '20', unit: 'Piura', department: 'Piura', macro: 'Costa Norte',
    cities: [
      { city: 'Piura', province: 'Piura', district: 'Piura', ubigeo: '200101', venue: 'Explanada Sol del Norte' },
      { city: 'Máncora', province: 'Talara', district: 'Máncora', ubigeo: '200704', venue: 'Arena del Pacífico' },
    ],
  },
  {
    id: 'ayacucho', ubigeo: '05', unit: 'Ayacucho', department: 'Ayacucho', macro: 'Sierra Centro-Sur',
    cities: [
      { city: 'Ayacucho', province: 'Huamanga', district: 'Ayacucho', ubigeo: '050101', venue: 'Plaza de los Arcos · Huamanga' },
      { city: 'Huanta', province: 'Huanta', district: 'Huanta', ubigeo: '050401', venue: 'Anfiteatro Esmeralda' },
    ],
  },
  {
    id: 'puno', ubigeo: '21', unit: 'Puno', department: 'Puno', macro: 'Sierra Sur',
    cities: [
      { city: 'Puno', province: 'Puno', district: 'Puno', ubigeo: '210101', venue: 'Explanada Totora · Titicaca' },
      { city: 'Juliaca', province: 'San Roman', district: 'Juliaca', ubigeo: '211101', venue: 'Coliseo Altiplano' },
    ],
  },
  {
    id: 'ica', ubigeo: '11', unit: 'Ica', department: 'Ica', macro: 'Costa Sur',
    cities: [
      { city: 'Ica', province: 'Ica', district: 'Ica', ubigeo: '110101', venue: 'Bodega del Sol' },
      { city: 'Paracas', province: 'Pisco', district: 'Paracas', ubigeo: '110505', venue: 'Bahía Sonora' },
      { city: 'Chincha Alta', province: 'Chincha', district: 'Chincha Alta', ubigeo: '110201', venue: 'Patio del Cajón' },
    ],
  },
  {
    id: 'lambayeque', ubigeo: '14', unit: 'Lambayeque', department: 'Lambayeque', macro: 'Costa Norte',
    cities: [
      { city: 'Chiclayo', province: 'Chiclayo', district: 'Chiclayo', ubigeo: '140101', venue: 'Explanada Sipán' },
      { city: 'Pimentel', province: 'Chiclayo', district: 'Pimentel', ubigeo: '140112', venue: 'Muelle de la Brisa' },
    ],
  },
  {
    id: 'junin', ubigeo: '12', unit: 'Junín', department: 'Junín', macro: 'Sierra/Selva Centro',
    cities: [
      { city: 'Huancayo', province: 'Huancayo', district: 'Huancayo', ubigeo: '120101', venue: 'Coliseo del Mantaro' },
      { city: 'Tarma', province: 'Tarma', district: 'Tarma', ubigeo: '120701', venue: 'Jardín Acústico' },
    ],
  },
  {
    id: 'cajamarca', ubigeo: '06', unit: 'Cajamarca', department: 'Cajamarca', macro: 'Sierra Norte',
    cities: [{ city: 'Cajamarca', province: 'Cajamarca', district: 'Cajamarca', ubigeo: '060101', venue: 'Patio Cumbe' }],
  },
  {
    id: 'callao', ubigeo: '07', unit: 'Callao', department: 'Callao', macro: 'Costa Centro',
    cities: [
      { city: 'Callao', province: 'Callao', district: 'Callao', ubigeo: '070101', venue: 'Patio Monumental del Puerto' },
      { city: 'La Punta', province: 'Callao', district: 'La Punta', ubigeo: '070105', venue: 'Malecón de la Bruma' },
    ],
  },
  {
    id: 'ancash', ubigeo: '02', unit: 'Áncash', department: 'Áncash', macro: 'Sierra/Costa Norte',
    cities: [
      { city: 'Huaraz', province: 'Huaraz', district: 'Huaraz', ubigeo: '020101', venue: 'Anfiteatro Cordillera' },
      { city: 'Chimbote', province: 'Santa', district: 'Chimbote', ubigeo: '021801', venue: 'Bahía Cultural' },
    ],
  },
  {
    id: 'loreto', ubigeo: '16', unit: 'Loreto', department: 'Loreto', macro: 'Selva Norte',
    cities: [{ city: 'Iquitos', province: 'Maynas', district: 'Iquitos', ubigeo: '160101', venue: 'Muelle Umbral · Amazonas' }],
  },
  {
    id: 'lima-prov', ubigeo: 'LP-15', unit: 'Lima Provincias', department: 'Lima', macro: 'Costa/Sierra Centro',
    cities: [
      { city: 'Huacho', province: 'Huaura', district: 'Huacho', ubigeo: '150801', venue: 'Explanada Huaura' },
      { city: 'Lunahuaná', province: 'Cañete', district: 'Lunahuaná', ubigeo: '150508', venue: 'Valle del Río' },
    ],
  },
  {
    id: 'san-martin', ubigeo: '22', unit: 'San Martín', department: 'San Martín', macro: 'Selva Norte',
    cities: [
      { city: 'Tarapoto', province: 'San Martin', district: 'Tarapoto', ubigeo: '220901', venue: 'Escenario Palmeras' },
      { city: 'Moyobamba', province: 'Moyobamba', district: 'Moyobamba', ubigeo: '220101', venue: 'Patio Orquídea' },
    ],
  },
  {
    id: 'tacna', ubigeo: '23', unit: 'Tacna', department: 'Tacna', macro: 'Costa Sur',
    cities: [{ city: 'Tacna', province: 'Tacna', district: 'Tacna', ubigeo: '230101', venue: 'Teatro Heroico Sur' }],
  },
  {
    id: 'huanuco', ubigeo: '10', unit: 'Huánuco', department: 'Huánuco', macro: 'Sierra/Selva Centro',
    cities: [
      { city: 'Huánuco', province: 'Huanuco', district: 'Huánuco', ubigeo: '100101', venue: 'Patio Pillco Mozo' },
      { city: 'Tingo María', province: 'Leoncio Prado', district: 'Rupa-Rupa', ubigeo: '100601', venue: 'Bosque Sonoro' },
    ],
  },
  {
    id: 'ucayali', ubigeo: '25', unit: 'Ucayali', department: 'Ucayali', macro: 'Selva Centro',
    cities: [{ city: 'Pucallpa', province: 'Coronel Portillo', district: 'Callería', ubigeo: '250101', venue: 'Malecón Yarinacocha' }],
  },
  {
    id: 'amazonas', ubigeo: '01', unit: 'Amazonas', department: 'Amazonas', macro: 'Selva/Sierra Norte',
    cities: [{ city: 'Chachapoyas', province: 'Chachapoyas', district: 'Chachapoyas', ubigeo: '010101', venue: 'Plaza de las Nubes' }],
  },
  {
    id: 'apurimac', ubigeo: '03', unit: 'Apurímac', department: 'Apurímac', macro: 'Sierra Sur',
    cities: [{ city: 'Abancay', province: 'Abancay', district: 'Abancay', ubigeo: '030101', venue: 'Auditorio Ampay' }],
  },
  {
    id: 'moquegua', ubigeo: '18', unit: 'Moquegua', department: 'Moquegua', macro: 'Costa/Sierra Sur',
    cities: [{ city: 'Moquegua', province: 'Mariscal Nieto', district: 'Moquegua', ubigeo: '180101', venue: 'Casa del Valle' }],
  },
  {
    id: 'tumbes', ubigeo: '24', unit: 'Tumbes', department: 'Tumbes', macro: 'Costa Norte',
    cities: [{ city: 'Tumbes', province: 'Tumbes', district: 'Tumbes', ubigeo: '240101', venue: 'Paseo de los Manglares' }],
  },
  {
    id: 'huancavelica', ubigeo: '09', unit: 'Huancavelica', department: 'Huancavelica', macro: 'Sierra Centro',
    cities: [{ city: 'Huancavelica', province: 'Huancavelica', district: 'Huancavelica', ubigeo: '090101', venue: 'Patio de las Tijeras' }],
  },
  {
    id: 'pasco', ubigeo: '19', unit: 'Pasco', department: 'Pasco', macro: 'Sierra/Selva Centro',
    cities: [{ city: 'Oxapampa', province: 'Oxapampa', district: 'Oxapampa', ubigeo: '190301', venue: 'Bosque de Neblina' }],
  },
  {
    id: 'madre-de-dios', ubigeo: '17', unit: 'Madre de Dios', department: 'Madre de Dios', macro: 'Selva Sur',
    cities: [{ city: 'Puerto Maldonado', province: 'Tambopata', district: 'Tambopata', ubigeo: '170101', venue: 'Ribera Tambopata' }],
  },
];

export interface EventTerritoryMeta {
  unitId: string;
  department: string;
  territoryUnit: string;
  province: string;
  district: string;
  ubigeo: string;
  isFree: boolean;
  isLocalTalent: boolean;
}

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export function resolveEventTerritory(ev: AforoEvent): EventTerritoryMeta {
  const cityNorm = norm(ev.city || '');
  const districtNorm = norm(ev.district || '');
  const isFree = ev.tiers.length > 0 && ev.tiers.every((t) => t.price === 0);
  const isLocalTalent = ev.genre === 'cultura' || ev.genre === 'cumbia-chicha';

  if (ev.territory) {
    const {territoryUnit,department,province,district,ubigeo}=ev.territory;
    const quota=TERRITORY_QUOTAS.find(item=>item.unit===territoryUnit);
    if (quota) return {unitId:quota.id,territoryUnit,department,province,district,ubigeo,isFree,isLocalTalent};
  }
  for (const quota of TERRITORY_QUOTAS) {
    const place =
      quota.cities.find((c) => norm(c.city) === cityNorm && (!districtNorm || norm(c.district) === districtNorm)) ??
      quota.cities.find((c) => norm(c.city) === cityNorm);
    if (place) {
      return {
        unitId: quota.id,
        department: quota.department,
        territoryUnit: quota.unit,
        province: place.province,
        district: ev.district || place.district,
        ubigeo: quota.id === 'lima-metro' && !districtNorm ? '150101' : place.ubigeo,
        isFree,
        isLocalTalent,
      };
    }
  }

  for (const quota of TERRITORY_QUOTAS) {
    if (
      norm(quota.unit) === cityNorm ||
      norm(quota.department) === cityNorm ||
      quota.cities.some((c) => norm(c.province) === cityNorm)
    ) {
      const place = quota.cities[0]!;
      return {
        unitId: quota.id,
        department: quota.department,
        territoryUnit: quota.unit,
        province: place.province,
        district: ev.district || place.district,
        ubigeo: place.ubigeo,
        isFree,
        isLocalTalent,
      };
    }
  }

  // Fallback limpio para eventos de Studio con ciudad fuera del catálogo predefinido
  return {
    unitId: 'lima-metro',
    department: ev.city || 'Perú',
    territoryUnit: ev.city || 'Lima Metropolitana',
    province: ev.city || 'Lima',
    district: ev.district || ev.city || '',
    ubigeo: '150101',
    isFree,
    isLocalTalent,
  };
}

/** Parsea coordenadas reales `lat,lng` provistas por API Core / Studio cuando existen. */
export function parseEventCoordinates(ev: AforoEvent): { lat: number; lng: number } | null {
  const raw = (ev.coordinates ?? '').trim();
  const match = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(raw);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return null;
  }
  return { lat, lng };
}

// 10 conciertos panorámicos prioritarios del Hero cinematográfico (todos presentes en el catálogo real publicado)
const HERO_SHOWCASE_SLUGS: readonly string[] = [
  'the-1975-aforo-sessions',
  'rufus-du-sol-after-dark',
  'bad-bunny-urban-night',
  'martin-garrix-electronic-night',
  'mon-laferte-noche-de-autor',
  'feid-ferxxo-session',
  'cigarettes-after-sex',
  'eva-ayllon-raices-del-peru',
  'daniela-darcourt-salsa-night',
  'corazon-serrano-en-vivo',
];

export function getHeroShowcaseEvents(all: readonly AforoEvent[]): AforoEvent[] {
  const picked = HERO_SHOWCASE_SLUGS.map((slug) => all.find((e) => e.slug === slug)).filter(
    (e): e is AforoEvent => Boolean(e),
  );
  if (picked.length >= 10) return picked.slice(0, 10);
  const used = new Set(picked.map((e) => e.id));
  const withPhoto = all.filter((e) => !used.has(e.id) && Boolean(e.image.photography?.src));
  const rest = all.filter((e) => !used.has(e.id) && !e.image.photography?.src);
  return [...picked, ...withPhoto, ...rest].slice(0, 10);
}

export function getHeroShowcaseSlugs(): Set<string> {
  return new Set(HERO_SHOWCASE_SLUGS);
}

/**
 * Selección editorial para el carrusel tridimensional (máximo 10 eventos reales únicos).
 * Nunca duplica eventos ni inventa métricas de popularidad.
 */
export function getEditorialCarouselEvents(
  all: readonly AforoEvent[],
  scope: 'local' | 'national',
  location: string,
): AforoEvent[] {
  const heroSlugs = getHeroShowcaseSlugs();

  const dedupeAndDiversify = (pool: readonly AforoEvent[], limit = 10): AforoEvent[] => {
    const uniqueById: AforoEvent[] = [];
    const seenIds = new Set<string>();
    for (const ev of pool) {
      if (seenIds.has(ev.id)) continue;
      seenIds.add(ev.id);
      uniqueById.push(ev);
    }

    const picked: AforoEvent[] = [];
    const seenArt = new Set<string>();
    const remainder: AforoEvent[] = [];

    for (const ev of uniqueById) {
      const artKey = ev.image.photography?.portrait ?? ev.image.photo;
      if (!seenArt.has(artKey)) {
        seenArt.add(artKey);
        picked.push(ev);
      } else {
        remainder.push(ev);
      }
      if (picked.length === limit) return picked;
    }

    for (const ev of remainder) {
      picked.push(ev);
      if (picked.length === limit) break;
    }
    return picked;
  };

  if (scope === 'national' || !location) {
    const nonHero = all.filter((ev) => !heroSlugs.has(ev.slug));
    // Si hay eventos publicados fuera del Hero (caso normal con 20 eventos), mostrarlos sin repetir el Hero
    if (nonHero.length > 0) {
      return dedupeAndDiversify(nonHero, 10);
    }
    return dedupeAndDiversify(all, 10);
  }

  const target = norm(location);
  const localPool = all.filter((ev) => {
    const meta = resolveEventTerritory(ev);
    return (
      norm(ev.city) === target ||
      norm(meta.territoryUnit) === target ||
      norm(meta.department) === target
    );
  });

  // Priorizar los que no están en el Hero pero incluir todos los reales de la región elegida
  const prioritized = [
    ...localPool.filter((e) => !heroSlugs.has(e.slug)),
    ...localPool.filter((e) => heroSlugs.has(e.slug)),
  ];

  return dedupeAndDiversify(prioritized, 10);
}

export function getEventsForTerritoryUnit(all: readonly AforoEvent[], unit: string): AforoEvent[] {
  if (!unit) return [...all];
  const target = norm(unit);
  return all.filter((ev) => {
    const meta = resolveEventTerritory(ev);
    return (
      norm(meta.territoryUnit) === target ||
      (target === 'lima metropolitana' && norm(ev.city) === 'lima')
    );
  });
}

export interface CatalogCitySummary {
  city: string;
  province: string;
  district: string;
  territoryUnit: string;
  department: string;
  ubigeo: string;
  macro: string;
  count: number;
}

export function getAllCatalogCities(all: readonly AforoEvent[]): CatalogCitySummary[] {
  const byCity = new Map<string, CatalogCitySummary>();
  for (const ev of all) {
    const meta = resolveEventTerritory(ev);
    const quota = TERRITORY_QUOTAS.find((q) => q.unit === meta.territoryUnit);
    const cityLabel = ev.city || meta.territoryUnit;
    const key = `${cityLabel}::${meta.territoryUnit}`;
    const prev = byCity.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      byCity.set(key, {
        city: cityLabel,
        province: meta.province,
        district: meta.district,
        territoryUnit: meta.territoryUnit,
        department: meta.department,
        ubigeo: meta.ubigeo,
        macro: quota?.macro ?? 'Perú',
        count: 1,
      });
    }
  }
  return [...byCity.values()].sort((a, b) => b.count - a.count || a.city.localeCompare(b.city, 'es'));
}

export function getCitiesForTerritoryUnit(all: readonly AforoEvent[], unit: string): CatalogCitySummary[] {
  return getAllCatalogCities(all).filter((c) => c.territoryUnit === unit);
}

export interface TerritoryUnitSummary {
  id: string;
  ubigeo: string;
  unit: string;
  department: string;
  macro: string;
  count: number;
  cities: CatalogCitySummary[];
  provinces: string[];
}

/** Resumen real de las 26 unidades comerciales de AFORO sobre el catálogo activo (sin inventar conteos). */
export function getTerritoryUnitSummaries(all: readonly AforoEvent[]): TerritoryUnitSummary[] {
  const allCities = getAllCatalogCities(all);
  return TERRITORY_QUOTAS.map((q) => {
    const unitEvents = getEventsForTerritoryUnit(all, q.unit);
    const cities = allCities.filter((c) => c.territoryUnit === q.unit);
    const provinces = [...new Set(q.cities.map((c) => c.province))];
    return {
      id: q.id,
      ubigeo: q.ubigeo,
      unit: q.unit,
      department: q.department,
      macro: q.macro,
      count: unitEvents.length,
      cities,
      provinces,
    };
  });
}
