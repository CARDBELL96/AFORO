// Adaptador real de Google Maps Platform para AFORO Web 1.6 (Escena Local).
// Reutiliza el mismo contrato seguro que studio/src/geography.ts (mismas variables y carga dinámica):
// - Solo lee claves públicas de navegador vía VITE_GOOGLE_MAPS_KEY y VITE_GOOGLE_MAPS_MAP_ID.
// - Carga el script de Maps JS bajo demanda una sola vez (singleton) únicamente al entrar a Ciudad/Recinto.
// - En producción las claves públicas deben restringirse por HTTP Referrer, APIs (Maps JavaScript API) y cuotas diarias.

export interface GeoBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface DiscoveryMapMarker {
  id: string;
  lat: number;
  lng: number;
  label: string;
  minPrice: number;
  count: number;
  active?: boolean;
  highlighted?: boolean;
}

type GoogleListener = { remove(): void };
type GoogleLatLngBounds = {
  getNorthEast(): { lat(): number; lng(): number };
  getSouthWest(): { lat(): number; lng(): number };
  extend(pos: { lat: number; lng: number }): void;
};
type GoogleMapInstance = {
  setCenter(pos: { lat: number; lng: number }): void;
  setZoom(zoom: number): void;
  getZoom(): number | undefined;
  getBounds(): GoogleLatLngBounds | undefined;
  fitBounds(bounds: GoogleLatLngBounds, padding?: number | { top: number; right: number; bottom: number; left: number }): void;
  addListener(event: string, fn: () => void): GoogleListener;
};
type GoogleAdvancedMarker = {
  position: { lat: number; lng: number };
  map: GoogleMapInstance | null;
  content: HTMLElement;
  zIndex?: number;
  addListener(event: string, fn: () => void): GoogleListener;
};
type GoogleMapsNamespace = {
  maps: {
    LatLngBounds: new () => GoogleLatLngBounds;
    importLibrary(name: string): Promise<unknown>;
  };
};
type GoogleWindow = Window & { google?: GoogleMapsNamespace };

export function getGoogleMapsConfig(): { key: string; mapId: string } | null {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  const key = env?.VITE_GOOGLE_MAPS_KEY?.trim() ?? '';
  const mapId = env?.VITE_GOOGLE_MAPS_MAP_ID?.trim() ?? '';
  if (!key || !mapId) return null;
  return { key, mapId };
}

export function isGoogleMapsConfigured(): boolean {
  return getGoogleMapsConfig() !== null;
}

let loadingPromise: Promise<GoogleMapsNamespace> | undefined;

function loadGoogleMaps(key: string): Promise<GoogleMapsNamespace> {
  const existing = (window as GoogleWindow).google;
  if (existing?.maps?.importLibrary) return Promise.resolve(existing);
  loadingPromise ??= new Promise<GoogleMapsNamespace>((resolve, reject) => {
    const script = document.createElement('script');
    script.src =
      'https://maps.googleapis.com/maps/api/js?' +
      new URLSearchParams({ key, v: 'weekly', loading: 'async', language: 'es', region: 'PE' });
    script.async = true;
    script.onload = () => {
      const g = (window as GoogleWindow).google;
      if (g?.maps?.importLibrary) resolve(g);
      else reject(new Error('google_maps_unavailable'));
    };
    script.onerror = () => {
      script.remove();
      reject(new Error('google_maps_unavailable'));
    };
    document.head.append(script);
  }).catch((err) => {
    loadingPromise = undefined;
    throw err;
  });
  return loadingPromise;
}

function formatShortPrice(v: number): string {
  return v === 0 ? 'Libre' : `S/ ${v}`;
}

/** Agrupa marcadores cercanos según el zoom actual de Google Maps para evitar solapamientos. */
function clusterGoogleMarkers(list: DiscoveryMapMarker[], zoom: number) {
  const degThreshold = zoom >= 15 ? 0.0007 : zoom === 14 ? 0.0018 : zoom === 13 ? 0.004 : 0.009;
  const used = new Set<string>();
  const groups: Array<{
    id: string;
    lat: number;
    lng: number;
    label: string;
    isCluster: boolean;
    active: boolean;
    highlighted: boolean;
    members: DiscoveryMapMarker[];
  }> = [];

  for (let i = 0; i < list.length; i++) {
    const cur = list[i]!;
    if (used.has(cur.id)) continue;
    used.add(cur.id);
    const members = [cur];
    for (let j = i + 1; j < list.length; j++) {
      const other = list[j]!;
      if (used.has(other.id)) continue;
      if (Math.hypot(other.lat - cur.lat, other.lng - cur.lng) < degThreshold) {
        used.add(other.id);
        members.push(other);
      }
    }
    if (members.length === 1) {
      groups.push({
        id: cur.id,
        lat: cur.lat,
        lng: cur.lng,
        label: cur.label,
        isCluster: false,
        active: Boolean(cur.active),
        highlighted: Boolean(cur.highlighted),
        members,
      });
    } else {
      const avgLat = members.reduce((s, m) => s + m.lat, 0) / members.length;
      const avgLng = members.reduce((s, m) => s + m.lng, 0) / members.length;
      const totalCount = members.reduce((s, m) => s + m.count, 0);
      const minP = Math.min(...members.map((m) => m.minPrice));
      groups.push({
        id: `gcluster-${members.map((m) => m.id).join('-')}`,
        lat: avgLat,
        lng: avgLng,
        label: `${totalCount} · ${formatShortPrice(minP)}+`,
        isCluster: true,
        active: members.some((m) => m.active),
        highlighted: members.some((m) => m.highlighted),
        members,
      });
    }
  }
  return groups;
}

export interface MountedGoogleDiscoveryMap {
  updateMarkers(markers: DiscoveryMapMarker[]): void;
  fitToMarkers(markers: DiscoveryMapMarker[], fallbackCenter: { lat: number; lng: number }, fallbackZoom: number): void;
  recenter(center: { lat: number; lng: number }, zoom: number): void;
  dispose(): void;
}

export async function mountGoogleDiscoveryMap(input: {
  container: HTMLElement;
  center: { lat: number; lng: number };
  zoom: number;
  markers: DiscoveryMapMarker[];
  onSelectMarker(id: string): void;
  onHoverMarker(id: string | null): void;
  onBoundsChanged(bounds: GeoBounds): void;
}): Promise<MountedGoogleDiscoveryMap> {
  const cfg = getGoogleMapsConfig();
  if (!cfg) throw new Error('google_maps_not_configured');

  const google = await loadGoogleMaps(cfg.key);
  const [mapsLib, markerLib] = await Promise.all([
    google.maps.importLibrary('maps'),
    google.maps.importLibrary('marker'),
  ]);
  const { Map } = mapsLib as { Map: new (el: HTMLElement, opts: object) => GoogleMapInstance };
  const { AdvancedMarkerElement } = markerLib as {
    AdvancedMarkerElement: new (opts: object) => GoogleAdvancedMarker;
  };

  const map = new Map(input.container, {
    center: input.center,
    zoom: input.zoom,
    mapId: cfg.mapId,
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: false,
    clickableIcons: false,
    gestureHandling: 'greedy',
    colorScheme: 'DARK',
  });

  let latestMarkers = input.markers;
  let mounted: { marker: GoogleAdvancedMarker; listeners: GoogleListener[] }[] = [];
  let suppressNextIdle = true;

  const clearMarkers = () => {
    for (const item of mounted) {
      item.listeners.forEach((l) => l.remove());
      item.marker.map = null;
    }
    mounted = [];
  };

  const renderMarkers = (list: DiscoveryMapMarker[]) => {
    latestMarkers = list;
    clearMarkers();
    const curZoom = map.getZoom() ?? input.zoom;
    const clustered = clusterGoogleMarkers(list, curZoom);

    for (const g of clustered) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `w15-price-pin ${g.active ? 'is-active' : ''} ${g.highlighted ? 'is-highlighted' : ''} ${g.isCluster ? 'is-cluster' : ''}`;
      btn.textContent = g.label;
      btn.addEventListener('mouseenter', () => input.onHoverMarker(g.members[0]?.id ?? null));
      btn.addEventListener('mouseleave', () => input.onHoverMarker(null));

      const adv = new AdvancedMarkerElement({
        map,
        position: { lat: g.lat, lng: g.lng },
        content: btn,
        zIndex: g.active ? 30 : g.highlighted ? 20 : g.isCluster ? 14 : 10,
      });
      const clickListener = adv.addListener('click', () => {
        if (g.isCluster) {
          suppressNextIdle = true;
          map.setCenter({ lat: g.lat, lng: g.lng });
          map.setZoom(Math.min(16, (map.getZoom() ?? 13) + 2));
          if (g.members[0]) input.onSelectMarker(g.members[0].id);
        } else {
          input.onSelectMarker(g.id);
        }
      });
      mounted.push({ marker: adv, listeners: [clickListener] });
    }
  };

  const fitToMarkers = (
    list: DiscoveryMapMarker[],
    fallbackCenter: { lat: number; lng: number },
    fallbackZoom: number,
  ) => {
    suppressNextIdle = true;
    if (list.length === 0) {
      map.setCenter(fallbackCenter);
      map.setZoom(fallbackZoom);
      return;
    }
    if (list.length === 1) {
      map.setCenter({ lat: list[0]!.lat, lng: list[0]!.lng });
      map.setZoom(Math.max(14, fallbackZoom));
      return;
    }
    const bounds = new google.maps.LatLngBounds();
    for (const m of list) bounds.extend({ lat: m.lat, lng: m.lng });
    map.fitBounds(bounds, { top: 64, right: 48, bottom: 96, left: 48 });
  };

  renderMarkers(input.markers);
  if (input.markers.length > 1) {
    fitToMarkers(input.markers, input.center, input.zoom);
  }

  const zoomListener = map.addListener('zoom_changed', () => {
    renderMarkers(latestMarkers);
  });

  const idleListener = map.addListener('idle', () => {
    if (suppressNextIdle) {
      suppressNextIdle = false;
      return;
    }
    const b = map.getBounds();
    if (!b) return;
    const ne = b.getNorthEast();
    const sw = b.getSouthWest();
    input.onBoundsChanged({
      north: ne.lat(),
      south: sw.lat(),
      east: ne.lng(),
      west: sw.lng(),
    });
  });

  return {
    updateMarkers: renderMarkers,
    fitToMarkers,
    recenter(center, zoom) {
      suppressNextIdle = true;
      map.setCenter(center);
      map.setZoom(zoom);
    },
    dispose() {
      zoomListener.remove();
      idleListener.remove();
      clearMarkers();
      input.container.replaceChildren();
    },
  };
}
