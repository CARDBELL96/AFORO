// Partición unificada y determinista del directorio territorial de AFORO Web 2.0 (heredado de Web 1.6.1).
// Resuelve las 26 unidades internas por identificador canónico (`TerritoryUnitSummary.id`)
// para evitar duplicados entre ciudades destacadas y departamentos/unidades comerciales.

import { REGION_PANORAMAS } from './region-media';
import type { CatalogCitySummary, TerritoryUnitSummary } from './peru-territory';

interface FeaturedTargetDef {
  unitId: string;
  displayTitle: string;
  primaryCity: string;
  primaryProvince: string;
}

const FEATURED_TARGETS: readonly FeaturedTargetDef[] = [
  { unitId: 'ayacucho', displayTitle: 'Ayacucho', primaryCity: 'Ayacucho', primaryProvince: 'Huamanga' },
  { unitId: 'lima-metro', displayTitle: 'Lima', primaryCity: 'Lima', primaryProvince: 'Lima' },
  { unitId: 'cusco', displayTitle: 'Cusco', primaryCity: 'Cusco', primaryProvince: 'Cusco' },
  { unitId: 'arequipa', displayTitle: 'Arequipa', primaryCity: 'Arequipa', primaryProvince: 'Arequipa' },
  { unitId: 'la-libertad', displayTitle: 'Trujillo', primaryCity: 'Trujillo', primaryProvince: 'Trujillo' },
  { unitId: 'loreto', displayTitle: 'Iquitos', primaryCity: 'Iquitos', primaryProvince: 'Maynas' },
];

export const FEATURED_TERRITORY_IDS: readonly string[] = FEATURED_TARGETS.map((f) => f.unitId);

const FEATURED_ID_SET = new Set(FEATURED_TERRITORY_IDS);

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export interface TerritorialDirectoryEntry {
  unitId: string;
  group: 'featured' | 'remaining';
  title: string;
  kicker: string;
  subtitle: string;
  image: string;
  imagePosition: string;
  eventCount: number;
  ubigeo: string;
  territoryUnit: string;
  department: string;
  primaryCity: string;
  primaryProvince: string;
  cities: readonly CatalogCitySummary[];
}

export interface PartitionedTerritorialDirectory {
  featured: TerritorialDirectoryEntry[];
  remaining: TerritorialDirectoryEntry[];
}

function buildEntry(
  unit: TerritoryUnitSummary,
  group: 'featured' | 'remaining',
  override?: FeaturedTargetDef,
): TerritorialDirectoryEntry {
  const media = REGION_PANORAMAS[unit.id];
  const firstCity = unit.cities[0];

  return {
    unitId: unit.id,
    group,
    title: override ? override.displayTitle : unit.unit,
    kicker: media?.regionLabel ?? unit.macro,
    subtitle: media?.subtitle ?? (unit.cities.map((c) => c.city).join(' · ') || unit.macro),
    image: media?.src ?? '/media/claude/city-lima.jpg',
    imagePosition: media?.position ?? '50% 50%',
    eventCount: unit.count,
    ubigeo: unit.ubigeo,
    territoryUnit: unit.unit,
    department: unit.department,
    primaryCity: override?.primaryCity ?? firstCity?.city ?? unit.unit,
    primaryProvince: override?.primaryProvince ?? firstCity?.province ?? unit.provinces[0] ?? unit.unit,
    cities: unit.cities,
  };
}

/**
 * Divide las 26 unidades territoriales en:
 * - 6 destinos destacados iniciales (ordenados priorizando `globalCity` si coincide con alguno)
 * - 20 territorios restantes ordenados alfabéticamente en español, sin duplicar ningún `unitId`.
 */
export function partitionTerritorialDirectory(
  units: readonly TerritoryUnitSummary[],
  globalCity?: string,
): PartitionedTerritorialDirectory {
  const byId = new Map(units.map((u) => [u.id, u]));

  let orderedTargets = [...FEATURED_TARGETS];
  if (globalCity && globalCity.toUpperCase() !== 'TODAS') {
    const target = normalize(globalCity);
    const hit = orderedTargets.find((t) => {
      const summary = byId.get(t.unitId);
      return (
        normalize(t.displayTitle) === target ||
        normalize(t.primaryCity) === target ||
        normalize(summary?.unit ?? '') === target ||
        normalize(summary?.department ?? '') === target
      );
    });
    if (hit) {
      orderedTargets = [hit, ...orderedTargets.filter((t) => t.unitId !== hit.unitId)];
    }
  }

  const featured: TerritorialDirectoryEntry[] = [];
  for (const def of orderedTargets) {
    const summary = byId.get(def.unitId);
    if (!summary) continue;
    featured.push(buildEntry(summary, 'featured', def));
  }

  const remaining: TerritorialDirectoryEntry[] = units
    .filter((u) => !FEATURED_ID_SET.has(u.id))
    .sort((a, b) => a.unit.localeCompare(b.unit, 'es'))
    .map((u) => buildEntry(u, 'remaining'));

  return { featured, remaining };
}
