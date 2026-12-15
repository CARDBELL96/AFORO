import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { AforoEvent } from '../data/events';
import {
  getCityCenter,
  resolveReferentialVenueCoords,
  verifiedDirectionsUrl,
} from '../data/peru-city-coords';
import { parseEventCoordinates } from '../data/peru-territory';
import { genreLabel, minPrice } from '../lib/filters';
import { dateLabel, formatPrice } from '../lib/format';
import {
  isGoogleMapsConfigured,
  mountGoogleDiscoveryMap,
  type DiscoveryMapMarker,
  type GeoBounds,
  type MountedGoogleDiscoveryMap,
} from '../lib/google-maps-adapter';
import { publicLabel } from '../lib/presentation';
import { Link } from '../router';
import { Icon } from './Icon';

export interface CartographicCityMapProps {
  unit: string;
  province: string;
  city: string;
  selectedVenue: string;
  events: AforoEvent[];
  highlightedEventId: string | null;
  highlightedVenue: string | null;
  boundsFilterActive: boolean;
  onHoverVenue: (venue: string | null) => void;
  onSelectVenue: (venue: string) => void;
  onSearchInBounds: (bounds: GeoBounds) => void;
  onClearBounds: () => void;
  onBackToTerritorial: () => void;
}

interface VenuePin {
  id: string;
  venue: string;
  district: string;
  lat: number;
  lng: number;
  verifiedStreet: boolean;
  precisionLabel: string;
  events: AforoEvent[];
  minPriceValue: number;
  priceLabel: string;
}

interface DisplayPin {
  id: string;
  lat: number;
  lng: number;
  label: string;
  isCluster: boolean;
  count: number;
  pins: VenuePin[];
  primaryVenue: string;
}

const MIN_ZOOM = 11;
const MAX_ZOOM = 16;

function formatPriceShort(v: number): string {
  return v === 0 ? 'Libre' : `S/ ${v}`;
}

function latLngToWorld(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = 256 * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldToLatLng(x: number, y: number, zoom: number): { lat: number; lng: number } {
  const scale = 256 * Math.pow(2, zoom);
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lng };
}

export function CartographicCityMap({
  unit,
  province,
  city,
  selectedVenue,
  events,
  highlightedEventId,
  highlightedVenue,
  boundsFilterActive,
  onHoverVenue,
  onSelectVenue,
  onSearchInBounds,
  onClearBounds,
  onBackToTerritorial,
}: CartographicCityMapProps) {
  const centerInfo = useMemo(() => getCityCenter(city), [city]);
  const [center, setCenter] = useState<{ lat: number; lng: number }>(() => ({
    lat: centerInfo?.lat ?? -12.0864,
    lng: centerInfo?.lng ?? -77.0322,
  }));
  const [zoom, setZoom] = useState<number>(() => centerInfo?.defaultZoom ?? 13);
  const [viewMoved, setViewMoved] = useState(false);
  const [pendingBounds, setPendingBounds] = useState<GeoBounds | null>(null);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [googleFailed, setGoogleFailed] = useState(false);

  const googleConfigured = isGoogleMapsConfigured();
  const useGoogle = googleConfigured && !googleFailed;

  const canvasRef = useRef<HTMLDivElement>(null);
  const googleHostRef = useRef<HTMLDivElement>(null);
  const googleInstanceRef = useRef<MountedGoogleDiscoveryMap | null>(null);
  const dragRef = useRef<{ active: boolean; x: number; y: number; startCenter: { lat: number; lng: number } }>({
    active: false,
    x: 0,
    y: 0,
    startCenter: center,
  });
  const [dragging, setDragging] = useState(false);
  const [boxSize, setBoxSize] = useState({ w: 540, h: 480 });

  // Agrupar eventos por recinto referencial georreferenciado
  const venuePins = useMemo<VenuePin[]>(() => {
    const byVenue = new Map<string, AforoEvent[]>();
    for (const ev of events) {
      if (ev.academicDemo) continue;
      const list = byVenue.get(ev.venue) ?? [];
      list.push(ev);
      byVenue.set(ev.venue, list);
    }

    const out: VenuePin[] = [];
    for (const [venue, list] of byVenue.entries()) {
      const sample = list[0]!;
      const realCoords = parseEventCoordinates(sample);
      const refCoords = realCoords ? null : resolveReferentialVenueCoords(sample.city, sample.district, venue);
      if (!realCoords && !refCoords) continue;
      const lat = realCoords ? realCoords.lat : refCoords!.lat;
      const lng = realCoords ? realCoords.lng : refCoords!.lng;
      const prices = list.map((e) => minPrice(e));
      const lowest = Math.min(...prices);
      out.push({
        id: `pin-${venue}`,
        venue,
        district: sample.district,
        lat,
        lng,
        verifiedStreet: Boolean(realCoords),
        precisionLabel: realCoords
          ? 'Coordenadas publicadas del recinto'
          : refCoords!.precisionLabel,
        events: list,
        minPriceValue: lowest,
        priceLabel: formatPriceShort(lowest),
      });
    }
    return out;
  }, [events]);

  // Re-centrar suavemente al cambiar de ciudad o recinto seleccionado
  useEffect(() => {
    if (selectedVenue) {
      const hit = venuePins.find((p) => p.venue === selectedVenue);
      if (hit) {
        setCenter({ lat: hit.lat, lng: hit.lng });
        setZoom(15);
        setSelectedPinId(hit.id);
        setViewMoved(false);
        return;
      }
    }
    if (centerInfo) {
      setCenter({ lat: centerInfo.lat, lng: centerInfo.lng });
      setZoom(centerInfo.defaultZoom);
      setSelectedPinId(null);
      setViewMoved(false);
    }
  }, [city, selectedVenue, centerInfo, venuePins]);

  // Medir contenedor real para proyección Mercator exacta
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const sync = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setBoxSize({ w: rect.width, h: rect.height });
      }
    };
    sync();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    ro?.observe(el);
    window.addEventListener('resize', sync, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', sync);
    };
  }, []);

  // Proyectar pines y agrupar marcadores cercanos según nivel de zoom (clustering espacial)
  const projectedDisplay = useMemo(() => {
    const cw = latLngToWorld(center.lat, center.lng, zoom);
    const screenPins = venuePins.map((pin) => {
      const pw = latLngToWorld(pin.lat, pin.lng, zoom);
      return {
        pin,
        sx: boxSize.w / 2 + (pw.x - cw.x),
        sy: boxSize.h / 2 + (pw.y - cw.y),
      };
    });

    const clusterRadius = zoom <= 12 ? 64 : zoom <= 13 ? 46 : 32;
    const used = new Set<string>();
    const clusters: Array<DisplayPin & { sx: number; sy: number }> = [];

    for (let i = 0; i < screenPins.length; i++) {
      const cur = screenPins[i]!;
      if (used.has(cur.pin.id)) continue;
      used.add(cur.pin.id);
      const group = [cur];

      for (let j = i + 1; j < screenPins.length; j++) {
        const other = screenPins[j]!;
        if (used.has(other.pin.id)) continue;
        if (Math.hypot(other.sx - cur.sx, other.sy - cur.sy) < clusterRadius) {
          used.add(other.pin.id);
          group.push(other);
        }
      }

      if (group.length === 1) {
        const p = cur.pin;
        clusters.push({
          id: p.id,
          lat: p.lat,
          lng: p.lng,
          label: p.events.length > 1 ? `${p.priceLabel} · ${p.events.length}` : p.priceLabel,
          isCluster: false,
          count: p.events.length,
          pins: [p],
          primaryVenue: p.venue,
          sx: cur.sx,
          sy: cur.sy,
        });
      } else {
        const avgLat = group.reduce((s, g) => s + g.pin.lat, 0) / group.length;
        const avgLng = group.reduce((s, g) => s + g.pin.lng, 0) / group.length;
        const avgSx = group.reduce((s, g) => s + g.sx, 0) / group.length;
        const avgSy = group.reduce((s, g) => s + g.sy, 0) / group.length;
        const totalEv = group.reduce((s, g) => s + g.pin.events.length, 0);
        const minP = Math.min(...group.map((g) => g.pin.minPriceValue));
        clusters.push({
          id: `cluster-${group.map((g) => g.pin.venue).join('-')}`,
          lat: avgLat,
          lng: avgLng,
          label: `${totalEv} · ${formatPriceShort(minP)}+`,
          isCluster: true,
          count: totalEv,
          pins: group.map((g) => g.pin),
          primaryVenue: group[0]!.pin.venue,
          sx: avgSx,
          sy: avgSy,
        });
      }
    }

    return clusters;
  }, [venuePins, center, zoom, boxSize]);

  // Calcular bounds actuales del canvas Mercator
  const computeCurrentBounds = (c = center, z = zoom): GeoBounds => {
    const cw = latLngToWorld(c.lat, c.lng, z);
    const nw = worldToLatLng(cw.x - boxSize.w / 2, cw.y - boxSize.h / 2, z);
    const se = worldToLatLng(cw.x + boxSize.w / 2, cw.y + boxSize.h / 2, z);
    return { north: nw.lat, south: se.lat, west: nw.lng, east: se.lng };
  };

  // Montar Google Maps Platform únicamente cuando exista configuración autorizada
  useEffect(() => {
    if (!useGoogle || !googleHostRef.current) return;
    let alive = true;
    const markers: DiscoveryMapMarker[] = venuePins.map((p) => ({
      id: p.id,
      lat: p.lat,
      lng: p.lng,
      label: p.events.length > 1 ? `${p.priceLabel} · ${p.events.length}` : p.priceLabel,
      minPrice: p.minPriceValue,
      count: p.events.length,
      active: selectedPinId === p.id || selectedVenue === p.venue,
      highlighted:
        highlightedVenue === p.venue || p.events.some((e) => e.id === highlightedEventId),
    }));

    void mountGoogleDiscoveryMap({
      container: googleHostRef.current,
      center,
      zoom,
      markers,
      onSelectMarker: (id) => setSelectedPinId(id),
      onHoverMarker: (id) => {
        const hit = venuePins.find((p) => p.id === id);
        onHoverVenue(hit?.venue ?? null);
      },
      onBoundsChanged: (bounds) => {
        if (!alive) return;
        setPendingBounds(bounds);
        setViewMoved(true);
      },
    })
      .then((inst) => {
        if (!alive) {
          inst.dispose();
          return;
        }
        googleInstanceRef.current = inst;
      })
      .catch(() => {
        if (alive) setGoogleFailed(true);
      });

    return () => {
      alive = false;
      googleInstanceRef.current?.dispose();
      googleInstanceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useGoogle, city]);

  // Actualizar marcadores en Google Maps cuando cambia resaltado o selección
  useEffect(() => {
    if (!useGoogle || !googleInstanceRef.current) return;
    googleInstanceRef.current.updateMarkers(
      venuePins.map((p) => ({
        id: p.id,
        lat: p.lat,
        lng: p.lng,
        label: p.events.length > 1 ? `${p.priceLabel} · ${p.events.length}` : p.priceLabel,
        minPrice: p.minPriceValue,
        count: p.events.length,
        active: selectedPinId === p.id || selectedVenue === p.venue,
        highlighted:
          highlightedVenue === p.venue || p.events.some((e) => e.id === highlightedEventId),
      })),
    );
  }, [useGoogle, venuePins, selectedPinId, selectedVenue, highlightedVenue, highlightedEventId]);

  // Ajuste automático de cámara en Google Maps al cambiar los resultados o recinto seleccionado
  useEffect(() => {
    if (!useGoogle || !googleInstanceRef.current) return;
    if (selectedVenue) {
      const hit = venuePins.find((p) => p.venue === selectedVenue);
      if (hit) {
        googleInstanceRef.current.recenter({ lat: hit.lat, lng: hit.lng }, 15);
        return;
      }
    }
    googleInstanceRef.current.fitToMarkers(
      venuePins.map((p) => ({
        id: p.id,
        lat: p.lat,
        lng: p.lng,
        label: p.priceLabel,
        minPrice: p.minPriceValue,
        count: p.events.length,
      })),
      center,
      centerInfo?.defaultZoom ?? 13,
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [useGoogle, selectedVenue, venuePins.length]);

  const handleZoom = (delta: number) => {
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom + delta));
    setZoom(nextZoom);
    setViewMoved(true);
    setPendingBounds(computeCurrentBounds(center, nextZoom));
  };

  const handleRecenter = () => {
    if (!centerInfo) return;
    setCenter({ lat: centerInfo.lat, lng: centerInfo.lng });
    setZoom(centerInfo.defaultZoom);
    setViewMoved(false);
    setPendingBounds(null);
    onClearBounds();
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (useGoogle || e.button !== 0) return;
    if ((e.target as Element).closest('button, a')) return;
    e.preventDefault();
    setDragging(true);
    dragRef.current = { active: true, x: e.clientX, y: e.clientY, startCenter: { ...center } };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    e.preventDefault();
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    const startW = latLngToWorld(dragRef.current.startCenter.lat, dragRef.current.startCenter.lng, zoom);
    const next = worldToLatLng(startW.x - dx, startW.y - dy, zoom);
    setCenter(next);
    if (Math.abs(dx) > 6 || Math.abs(dy) > 6) {
      setViewMoved(true);
      setPendingBounds(computeCurrentBounds(next, zoom));
    }
  };

  const onPointerUp = () => {
    dragRef.current.active = false;
    setDragging(false);
  };

  const activePreviewPin = useMemo(
    () => venuePins.find((p) => p.id === selectedPinId) ?? null,
    [venuePins, selectedPinId],
  );
  const activePreviewEvent = activePreviewPin?.events[0] ?? null;

  // Escala aproximada en km según zoom y latitud
  const kmScale = useMemo(() => {
    const metersPerPx = (156543.03392 * Math.cos((center.lat * Math.PI) / 180)) / Math.pow(2, zoom);
    const dist = metersPerPx * 96;
    return dist >= 1000 ? `${(dist / 1000).toFixed(1)} km` : `${Math.round(dist / 50) * 50 || 100} m`;
  }, [center.lat, zoom]);

  const directionsHref = activePreviewPin
    ? verifiedDirectionsUrl({
        lat: activePreviewPin.lat,
        lng: activePreviewPin.lng,
        verifiedStreet: activePreviewPin.verifiedStreet,
      })
    : null;

  return (
    <div
      className="w15-carto"
      data-carto-mode={useGoogle ? 'google' : 'fallback'}
      data-carto-city={city}
    >
      <div className="w15-carto__bar">
        <button type="button" className="w15-carto__back" onClick={onBackToTerritorial}>
          ← Mapa territorial ({unit})
        </button>

        <div className="w15-carto__controls" role="group" aria-label="Controles de mapa de ciudad">
          <button
            type="button"
            className="w12-map__zoom-btn"
            aria-label="Acercar mapa de ciudad"
            onClick={() => handleZoom(1)}
            disabled={zoom >= MAX_ZOOM}
          >
            +
          </button>
          <span className="w12-map__zoom-val">Z{zoom}</span>
          <button
            type="button"
            className="w12-map__zoom-btn"
            aria-label="Alejar mapa de ciudad"
            onClick={() => handleZoom(-1)}
            disabled={zoom <= MIN_ZOOM}
          >
            −
          </button>
          <button type="button" className="w12-map__zoom-reset" onClick={handleRecenter}>
            Centrar
          </button>
        </div>
      </div>

      {/* Aviso honesto sobre modo cartográfico activo (Google Maps autorizado vs fallback referencial DEMO) */}
      <div className={`w15-carto__status ${useGoogle ? 'is-google' : 'is-fallback'}`} role="status">
        <span className="w15-carto__dot" aria-hidden="true" />
        {useGoogle ? (
          <span>
            <strong>Google Maps Platform activo</strong> · Vista de {city} ({province})
          </span>
        ) : (
          <span>
            <strong>Fallback cartográfico referencial DEMO</strong> · Google Maps Platform no configurado (no es cartografía real de calles)
          </span>
        )}
      </div>

      <div
        ref={canvasRef}
        className={`w15-carto__stage ${dragging ? 'is-dragging' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        role="region"
        aria-label={`Exploración geográfica de ${city}, ${province} (${venuePins.length} recintos referenciales DEMO)`}
      >
        {/* Botón flotante «Buscar en esta zona» */}
        {(viewMoved || boundsFilterActive) && (
          <div className="w14-map__area-bar">
            {viewMoved && (
              <button
                type="button"
                className="w14-map__area-btn"
                onClick={() => {
                  onSearchInBounds(pendingBounds ?? computeCurrentBounds());
                  setViewMoved(false);
                }}
              >
                <Icon name="search" size={14} /> Buscar en esta zona
              </button>
            )}
            {boundsFilterActive && (
              <button
                type="button"
                className="w14-map__area-clear"
                onClick={() => {
                  onClearBounds();
                  setViewMoved(false);
                }}
              >
                Quitar filtro de zona ×
              </button>
            )}
          </div>
        )}

        {useGoogle ? (
          <div ref={googleHostRef} className="w15-carto__google-host" />
        ) : (
          <>
            {/* Lienzo Mercator honesto con retícula de coordenadas y escala real (sin fingir calles inexistentes) */}
            <div className="w15-carto__grid" aria-hidden="true">
              <div className="w15-carto__axis-lat">
                <span>{Math.abs(center.lat + 0.008).toFixed(3)}°S</span>
                <span>{Math.abs(center.lat).toFixed(3)}°S</span>
                <span>{Math.abs(center.lat - 0.008).toFixed(3)}°S</span>
              </div>
              <div className="w15-carto__axis-lng">
                <span>{Math.abs(center.lng - 0.01).toFixed(3)}°O</span>
                <span>{Math.abs(center.lng).toFixed(3)}°O</span>
                <span>{Math.abs(center.lng + 0.01).toFixed(3)}°O</span>
              </div>
              <div className="w15-carto__city-watermark">
                <span>{province.toUpperCase()}</span>
                <strong>{city.toUpperCase()}</strong>
                <small>
                  {center.lat.toFixed(4)}, {center.lng.toFixed(4)} · Centro referencial DEMO
                </small>
              </div>
              <div className="w15-carto__scale">
                <span className="w15-carto__scale-bar" />
                <span>≈ {kmScale}</span>
              </div>
            </div>

            {/* Marcadores con precios y agrupación espacial estilo Airbnb */}
            <div className="w15-carto__pins">
              {projectedDisplay.map((item) => {
                const isOffscreen =
                  item.sx < -40 || item.sx > boxSize.w + 40 || item.sy < -30 || item.sy > boxSize.h + 30;
                if (isOffscreen) return null;

                const isSelected =
                  selectedPinId === item.id ||
                  item.pins.some((p) => p.venue === selectedVenue || p.id === selectedPinId);
                const isHighlighted = item.pins.some(
                  (p) =>
                    p.venue === highlightedVenue ||
                    p.events.some((ev) => ev.id === highlightedEventId),
                );

                return (
                  <button
                    key={item.id}
                    type="button"
                    data-price-pin={item.primaryVenue}
                    className={`w15-price-pin ${item.isCluster ? 'is-cluster' : ''} ${isSelected ? 'is-active' : ''} ${isHighlighted ? 'is-highlighted' : ''}`}
                    style={{ left: `${item.sx.toFixed(1)}px`, top: `${item.sy.toFixed(1)}px` }}
                    aria-pressed={isSelected}
                    aria-label={
                      item.isCluster
                        ? `Grupo de ${item.pins.length} recintos con ${item.count} eventos DEMO (${item.label})`
                        : `${publicLabel(item.primaryVenue)}: ${item.count} eventos DEMO desde ${item.label}`
                    }
                    onMouseEnter={() => onHoverVenue(item.primaryVenue)}
                    onMouseLeave={() => onHoverVenue(null)}
                    onClick={() => {
                      if (item.isCluster) {
                        const nextZ = Math.min(MAX_ZOOM, zoom + 2);
                        setCenter({ lat: item.lat, lng: item.lng });
                        setZoom(nextZ);
                        setSelectedPinId(item.pins[0]?.id ?? null);
                      } else {
                        setSelectedPinId(item.id);
                      }
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </>
        )}

        {/* Tarjeta flotante de vista previa al seleccionar un marcador (estilo Airbnb) */}
        {activePreviewPin && activePreviewEvent && (
          <article className="w15-carto__preview" aria-label={`Vista previa de ${publicLabel(activePreviewPin.venue)}`}>
            <button
              type="button"
              className="w15-carto__preview-close"
              aria-label="Cerrar vista previa del marcador"
              onClick={() => setSelectedPinId(null)}
            >
              ×
            </button>

            <div className="w15-carto__preview-row">
              <img
                src={activePreviewEvent.image.photography?.src ?? activePreviewEvent.image.photo}
                alt={activePreviewEvent.title}
                loading="lazy"
              />
              <div className="w15-carto__preview-body">
                <span className="w15-carto__preview-tag">
                  {genreLabel(activePreviewEvent.genre)} · {activePreviewPin.events.length}{' '}
                  {activePreviewPin.events.length === 1 ? 'evento DEMO' : 'eventos DEMO'}
                </span>
                <h4>{publicLabel(activePreviewEvent.title)}</h4>
                <p>
                  {publicLabel(activePreviewPin.venue)} · {dateLabel(activePreviewEvent)}
                </p>
                <div className="w15-carto__preview-foot">
                  <strong>{activePreviewPin.priceLabel}</strong>
                  <div className="w15-carto__preview-btns">
                    <button
                      type="button"
                      className="w15-carto__mini-btn"
                      onClick={() => onSelectVenue(activePreviewPin.venue)}
                    >
                      Ver recinto
                    </button>
                    <Link to={`/eventos/${activePreviewEvent.slug}`} className="w15-carto__mini-cta">
                      Ver ficha →
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            <div className="w15-carto__preview-meta">
              <span>{activePreviewPin.precisionLabel}</span>
              {directionsHref ? (
                <a href={directionsHref} target="_blank" rel="noreferrer" className="w15-carto__dir-link">
                  Cómo llegar ↗
                </a>
              ) : (
                <span className="w15-carto__dir-disabled">
                  Indicaciones desactivadas (recinto DEMO sin dirección real)
                </span>
              )}
            </div>
          </article>
        )}
      </div>

      <div className="w12-map__foot" data-ubigeo={centerInfo?.ubigeo ?? ''}>
        <span className="w12-map__prov">
          <Icon name="pin" size={14} />
          <span>
            {city} · Prov. {province} · Coordenadas referenciales DEMO (sin direcciones reales de calle).
          </span>
        </span>
      </div>
    </div>
  );
}
