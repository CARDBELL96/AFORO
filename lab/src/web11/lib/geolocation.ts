// Motor de geolocalización territorial con privacidad estricta para AFORO Web 1.3.
// - Nunca solicita permisos automáticamente: solo se invoca tras acción explícita «Usar mi ubicación».
// - Resuelve departamento y provincia/ciudad mediante ray-casting sobre polígonos administrativos verificados del INEI.
// - No persiste coordenadas precisas, no las envía por red ni las imprime en consola.
// - Solo la preferencia territorial resuelta (nombre de unidad/ciudad) puede recordarse opcionalmente.

import {
  PERU_REGIONS_GEO,
  VERIFIED_PROVINCE_CITIES,
  type LonLatRing,
  type PeruRegionGeo,
} from '../data/peru-regions-geo.ts';

export type GeoResolutionStatus =
  | 'resolved_city'
  | 'resolved_department_needs_city'
  | 'imprecise_department'
  | 'outside_peru'
  | 'permission_denied'
  | 'position_unavailable'
  | 'timeout'
  | 'unsupported';

export interface GeoResolution {
  status: GeoResolutionStatus;
  unit?: string;
  city?: string;
  province?: string;
  ubigeoLabel?: string;
  message: string;
  requiresManualCity?: boolean;
}

const LOCATION_PREF_KEY = 'aforo.web11.location.v1';
const MAX_CITY_ACCURACY_METERS = 35_000;
const MAX_DEPT_ACCURACY_METERS = 120_000;

export interface SavedLocationPreference {
  unit: string;
  city?: string;
  source: 'geolocation' | 'manual';
}

/** Guarda únicamente la preferencia territorial (nunca lat/lon precisos). */
export function saveLocationPreference(pref: SavedLocationPreference | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!pref) {
      window.localStorage.removeItem(LOCATION_PREF_KEY);
    } else {
      window.localStorage.setItem(LOCATION_PREF_KEY, JSON.stringify({
        unit: pref.unit,
        city: pref.city || undefined,
        source: pref.source,
      }));
    }
  } catch {
    // Almacenamiento deshabilitado
  }
}

export function readLocationPreference(): SavedLocationPreference | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LOCATION_PREF_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedLocationPreference>;
    if (typeof parsed.unit === 'string' && parsed.unit.trim()) {
      return {
        unit: parsed.unit,
        city: typeof parsed.city === 'string' ? parsed.city : undefined,
        source: parsed.source === 'geolocation' ? 'geolocation' : 'manual',
      };
    }
    return null;
  } catch {
    return null;
  }
}

function pointInRing(lon: number, lat: number, ring: LonLatRing): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersects = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersects) inside = !inside;
  }
  return inside;
}

function pointInBbox(lon: number, lat: number, bbox: readonly [number, number, number, number]): boolean {
  return lon >= bbox[0] && lon <= bbox[2] && lat >= bbox[1] && lat <= bbox[3];
}

function findVerifiedRegion(lon: number, lat: number): PeruRegionGeo | null {
  // Evaluar primero territorios compactos (Callao, Lima Metropolitana, Tumbes) antes de polígonos envolventes
  const priority = ['callao', 'lima-metro', 'tumbes'];
  const ordered = [
    ...priority.map((id) => PERU_REGIONS_GEO.find((r) => r.id === id)).filter((r): r is PeruRegionGeo => Boolean(r)),
    ...PERU_REGIONS_GEO.filter((r) => !priority.includes(r.id)),
  ];

  for (const region of ordered) {
    if (!pointInBbox(lon, lat, region.geoBbox)) continue;
    for (const ring of region.geoRings) {
      if (pointInRing(lon, lat, ring)) return region;
    }
  }
  return null;
}

function findVerifiedProvinceCity(lon: number, lat: number, unit: string) {
  for (const entry of VERIFIED_PROVINCE_CITIES) {
    if (entry.unit !== unit) continue;
    if (!pointInBbox(lon, lat, entry.geoBbox)) continue;
    for (const ring of entry.geoRings) {
      if (pointInRing(lon, lat, ring)) return entry;
    }
  }
  return null;
}

/**
 * Resuelve coordenadas efímeras en memoria usando únicamente límites administrativos verificados del INEI.
 * No inventa ciudades si la ubicación cae en una provincia sin ciudad en el catálogo o si la precisión es baja.
 */
export function resolveCoordinatesInPeru(
  latitude: number,
  longitude: number,
  accuracyMeters = 100,
): GeoResolution {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return {
      status: 'position_unavailable',
      message: 'No pudimos leer una ubicación válida. Elige tu territorio manualmente.',
      requiresManualCity: true,
    };
  }

  const region = findVerifiedRegion(longitude, latitude);
  if (!region) {
    return {
      status: 'outside_peru',
      message: 'Tu ubicación actual se encuentra fuera del Perú. Puedes explorar cualquier departamento manualmente.',
      requiresManualCity: true,
    };
  }

  // Precisión demasiado baja para asegurar una ciudad específica
  if (Number.isFinite(accuracyMeters) && accuracyMeters > MAX_DEPT_ACCURACY_METERS) {
    return {
      status: 'imprecise_department',
      unit: region.unit,
      ubigeoLabel: region.ubigeoLabel,
      message: `Ubicación aproximada en ${region.unit} (precisión baja). Selecciona tu ciudad manualmente para mayor exactitud.`,
      requiresManualCity: true,
    };
  }

  if (Number.isFinite(accuracyMeters) && accuracyMeters > MAX_CITY_ACCURACY_METERS) {
    return {
      status: 'imprecise_department',
      unit: region.unit,
      ubigeoLabel: region.ubigeoLabel,
      message: `Ubicación detectada en ${region.unit}, pero con precisión limitada. Confirma tu ciudad manualmente.`,
      requiresManualCity: true,
    };
  }

  const provMatch = findVerifiedProvinceCity(longitude, latitude, region.unit);
  if (provMatch) {
    return {
      status: 'resolved_city',
      unit: region.unit,
      province: provMatch.province,
      city: provMatch.city,
      ubigeoLabel: region.ubigeoLabel,
      message: `Ubicación verificada en ${provMatch.city} (${region.unit} · ${region.ubigeoLabel}).`,
      requiresManualCity: false,
    };
  }

  // Departamento verificado, pero la provincia exacta no tiene una ciudad directa mapeada: no inventar ciudad
  return {
    status: 'resolved_department_needs_city',
    unit: region.unit,
    ubigeoLabel: region.ubigeoLabel,
    message: `Te encuentras en ${region.unit}. Elige una ciudad disponible dentro del departamento para ver su agenda urbana.`,
    requiresManualCity: true,
  };
}

/**
 * Solicita la ubicación del navegador solo bajo invocación explícita del usuario.
 * Las coordenadas se descartan inmediatamente tras resolver el territorio.
 */
export function requestUserTerritory(): Promise<GeoResolution> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return Promise.resolve({
      status: 'unsupported',
      message: 'Tu navegador no soporta geolocalización. Elige tu departamento o ciudad manualmente.',
      requiresManualCity: true,
    });
  }

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const res = resolveCoordinatesInPeru(
          pos.coords.latitude,
          pos.coords.longitude,
          pos.coords.accuracy,
        );
        resolve(res);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          resolve({
            status: 'permission_denied',
            message: 'Permiso de ubicación denegado. Puedes elegir tu departamento o ciudad manualmente en cualquier momento.',
            requiresManualCity: true,
          });
        } else if (err.code === err.TIMEOUT) {
          resolve({
            status: 'timeout',
            message: 'Se agotó el tiempo de espera al consultar tu ubicación. Intenta nuevamente o elige tu ciudad manualmente.',
            requiresManualCity: true,
          });
        } else {
          resolve({
            status: 'position_unavailable',
            message: 'No pudimos obtener tu ubicación (servicio desactivado o señal no disponible). Selecciona tu territorio manualmente.',
            requiresManualCity: true,
          });
        }
      },
      {
        enableHighAccuracy: false,
        timeout: 9000,
        maximumAge: 300_000,
      },
    );
  });
}
