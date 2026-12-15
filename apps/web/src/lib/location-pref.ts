// Preferencia territorial ligera (sin coordenadas precisas ni importación de geometrías).
// Permite mantener el bundle inicial liviano cargando las geometrías solo bajo demanda.

const LOCATION_PREF_KEY = 'aforo.web11.location.v1';

export interface SavedLocationPreference {
  unit: string;
  city?: string;
  source: 'geolocation' | 'manual';
}

export function saveLocationPreference(pref: SavedLocationPreference | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!pref) {
      window.localStorage.removeItem(LOCATION_PREF_KEY);
    } else {
      window.localStorage.setItem(
        LOCATION_PREF_KEY,
        JSON.stringify({
          unit: pref.unit,
          city: pref.city || undefined,
          source: pref.source,
        }),
      );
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
