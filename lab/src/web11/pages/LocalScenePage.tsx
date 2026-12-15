import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { GENRES, type GenreId } from '../data/events';
import { resolveReferentialVenueCoords } from '../data/peru-city-coords';
import { PERU_REGIONS_GEO } from '../data/peru-regions-geo';
import { REGION_PANORAMAS } from '../data/region-media';
import {
  eventMeta,
  getCitiesForTerritoryUnit,
  getEventsForTerritoryUnit,
  TERRITORY_QUOTAS,
} from '../data/web11-catalog';
import { currentSearch, Link, navigate, useRoute } from '../router';
import { genreLabel, minPrice } from '../lib/filters';
import { dateLabel, formatPrice } from '../lib/format';
import { requestUserTerritory, type GeoResolution } from '../lib/geolocation';
import type { GeoBounds } from '../lib/google-maps-adapter';
import { saveLocationPreference } from '../lib/location-pref';
import { useDocumentTitle } from '../lib/hooks';
import { publicLabel } from '../lib/presentation';
import { useStore } from '../lib/store';
import { Icon } from '../components/Icon';
import { PeruInteractiveMap } from '../components/PeruInteractiveMap';

const CartographicCityMap = lazy(() =>
  import('../components/CartographicCityMap').then((m) => ({ default: m.CartographicCityMap })),
);

const normalize = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

type DateBucket = '' | '14d' | '30d' | 'later';
type PriceBucket = '' | 'free' | 'up60' | 'up120';

function parseSceneQuery(search: string): { region: string; province: string; city: string; venue: string } {
  const params = new URLSearchParams(search);
  return {
    region: params.get('region') ?? '',
    province: params.get('province') ?? '',
    city: params.get('city') ?? '',
    venue: params.get('venue') ?? '',
  };
}

function buildSceneHref(region: string, province: string, city: string, venue: string): string {
  const params = new URLSearchParams();
  if (region) params.set('region', region);
  if (province) params.set('province', province);
  if (city) params.set('city', city);
  if (venue) params.set('venue', venue);
  const qs = params.toString();
  return qs ? `/escena-local?${qs}` : '/escena-local';
}

export function LocalScenePage() {
  const { search } = useRoute();
  const { events, now, setGlobalCity } = useStore();
  const initial = parseSceneQuery(search || currentSearch());

  const [selectedUnit, setSelectedUnit] = useState<string>(initial.region);
  const [selectedProvince, setSelectedProvince] = useState<string>(initial.province);
  const [selectedCity, setSelectedCity] = useState<string>(initial.city);
  const [selectedVenue, setSelectedVenue] = useState<string>(initial.venue);
  const [forceTerritorial, setForceTerritorial] = useState(false);

  const [highlightedUnit, setHighlightedUnit] = useState<string | null>(null);
  const [highlightedEventId, setHighlightedEventId] = useState<string | null>(null);
  const [highlightedVenue, setHighlightedVenue] = useState<string | null>(null);
  const [areaUnits, setAreaUnits] = useState<string[] | null>(null);
  const [cityBounds, setCityBounds] = useState<GeoBounds | null>(null);

  const [query, setQuery] = useState('');
  const [genreFilter, setGenreFilter] = useState<GenreId | ''>('');
  const [dateFilter, setDateFilter] = useState<DateBucket>('');
  const [priceFilter, setPriceFilter] = useState<PriceBucket>('');

  const [geoLoading, setGeoLoading] = useState(false);
  const [geoResult, setGeoResult] = useState<GeoResolution | null>(null);
  const [mobileSheetExpanded, setMobileSheetExpanded] = useState(true);

  useEffect(() => {
    const parsed = parseSceneQuery(search);
    setSelectedUnit(parsed.region);
    setSelectedProvince(parsed.province);
    setSelectedCity(parsed.city);
    setSelectedVenue(parsed.venue);
    setAreaUnits(null);
    setCityBounds(null);
    setForceTerritorial(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [search]);

  const activeRegion = useMemo(
    () => (selectedUnit ? PERU_REGIONS_GEO.find((r) => r.unit === selectedUnit) ?? null : null),
    [selectedUnit],
  );

  // Resolver provincia automáticamente si llega ?region=...&city=... sin parámetro province explícito
  const resolvedProvince = useMemo(() => {
    if (selectedProvince) return selectedProvince;
    if (!activeRegion || !selectedCity) return '';
    const quota = TERRITORY_QUOTAS.find((q) => q.unit === activeRegion.unit);
    const cityDef = quota?.cities.find((c) => normalize(c.city) === normalize(selectedCity));
    return cityDef?.province ?? '';
  }, [selectedProvince, activeRegion, selectedCity]);

  // Navegación geográfica progresiva completa:
  // 1: Perú -> 2: Departamento -> 3: Provincia -> 4: Ciudad (transición cartográfica) -> 5: Recinto -> (6: Ficha Evento)
  const level: 1 | 2 | 3 | 4 | 5 =
    activeRegion && selectedCity && selectedVenue
      ? 5
      : activeRegion && selectedCity
        ? 4
        : activeRegion && resolvedProvince
          ? 3
          : activeRegion
            ? 2
            : 1;

  const showCartographicMap = (level === 4 || level === 5) && !forceTerritorial;

  useDocumentTitle(
    level === 5
      ? `${publicLabel(selectedVenue)} · ${selectedCity} · Escena Local · AFORO`
      : level === 4
        ? `${selectedCity} · Prov. ${resolvedProvince} · Escena Local · AFORO`
        : level === 3
          ? `Prov. ${resolvedProvince} · ${activeRegion?.unit} · Escena Local · AFORO`
          : level === 2
            ? `${activeRegion?.unit} · Escena Local · AFORO`
            : 'Escena Local · Perú · AFORO',
  );

  const goTo = (nextUnit: string, nextProvince = '', nextCity = '', nextVenue = '') => {
    setSelectedUnit(nextUnit);
    setSelectedProvince(nextProvince);
    setSelectedCity(nextCity);
    setSelectedVenue(nextVenue);
    setAreaUnits(null);
    setCityBounds(null);
    setForceTerritorial(false);
    if (nextCity) {
      setGlobalCity(nextCity);
      saveLocationPreference({ unit: nextUnit, city: nextCity, source: 'manual' });
    } else if (nextUnit) {
      setGlobalCity(nextUnit);
      saveLocationPreference({ unit: nextUnit, source: 'manual' });
    }
    navigate(buildSceneHref(nextUnit, nextProvince, nextCity, nextVenue));
  };

  const handleUseMyLocation = async () => {
    setGeoLoading(true);
    setGeoResult(null);
    const result = await requestUserTerritory();
    setGeoLoading(false);
    setGeoResult(result);

    if (result.unit) {
      const targetCity = result.status === 'resolved_city' && result.city ? result.city : '';
      const quota = TERRITORY_QUOTAS.find((q) => q.unit === result.unit);
      const cityDef = targetCity ? quota?.cities.find((c) => normalize(c.city) === normalize(targetCity)) : undefined;
      const targetProv = cityDef?.province ?? '';
      saveLocationPreference({ unit: result.unit, city: targetCity || undefined, source: 'geolocation' });
      setGlobalCity(targetCity || result.unit);
      setSelectedUnit(result.unit);
      setSelectedProvince(targetProv);
      setSelectedCity(targetCity);
      setSelectedVenue('');
      navigate(buildSceneHref(result.unit, targetProv, targetCity, ''));
    }
  };

  // Filtrado compacto compartido (género, fecha, precio, búsqueda sin tildes)
  const applyCommonFilters = (pool: typeof events) => {
    const q = normalize(query);
    const nowMs = now.getTime();
    const dayMs = 86_400_000;
    return pool.filter((ev) => {
      if (genreFilter && ev.genre !== genreFilter) return false;
      const p = minPrice(ev);
      if (priceFilter === 'free' && p !== 0) return false;
      if (priceFilter === 'up60' && p > 60) return false;
      if (priceFilter === 'up120' && p > 120) return false;
      if (dateFilter) {
        const diffDays = (new Date(ev.startsAt).getTime() - nowMs) / dayMs;
        if (dateFilter === '14d' && diffDays > 14) return false;
        if (dateFilter === '30d' && diffDays > 30) return false;
        if (dateFilter === 'later' && diffDays <= 30) return false;
      }
      if (!q) return true;
      const meta = eventMeta(ev.id);
      const hay = normalize(
        `${ev.title} ${ev.artist} ${ev.city} ${ev.district} ${ev.venue} ${meta?.province ?? ''} ${meta?.territoryUnit ?? ''} ${meta?.ubigeo ?? ''} ${ev.tags.join(' ')}`,
      );
      return hay.includes(q);
    });
  };

  const filteredGlobalPool = useMemo(
    () => applyCommonFilters(events),
    [events, genreFilter, dateFilter, priceFilter, query, now],
  );

  const countsByUnit = useMemo(() => {
    const map: Record<string, number> = {};
    for (const quota of TERRITORY_QUOTAS) map[quota.unit] = 0;
    for (const ev of filteredGlobalPool) {
      const meta = eventMeta(ev.id);
      const key = meta?.territoryUnit ?? (ev.city === 'Lima' ? 'Lima Metropolitana' : ev.city);
      map[key] = (map[key] ?? 0) + 1;
    }
    return map;
  }, [filteredGlobalPool]);

  const countsByCity = useMemo(() => {
    const map: Record<string, number> = {};
    for (const ev of filteredGlobalPool) {
      map[ev.city] = (map[ev.city] ?? 0) + 1;
    }
    return map;
  }, [filteredGlobalPool]);

  const deptCities = useMemo(
    () => (activeRegion ? getCitiesForTerritoryUnit(events, activeRegion.unit) : []),
    [events, activeRegion],
  );

  const provinceCities = useMemo(() => {
    if (!resolvedProvince) return deptCities;
    return deptCities.filter((c) => normalize(c.province) === normalize(resolvedProvince));
  }, [deptCities, resolvedProvince]);

  // Pool activo según nivel (Perú / Zona visible / Departamento / Provincia / Ciudad / Recinto / Bounds cartográficos)
  const visibleEvents = useMemo(() => {
    let base = filteredGlobalPool;
    if (areaUnits && areaUnits.length > 0 && level === 1) {
      const allowed = new Set(areaUnits);
      base = base.filter((ev) => {
        const meta = eventMeta(ev.id);
        const unit = meta?.territoryUnit ?? (ev.city === 'Lima' ? 'Lima Metropolitana' : ev.city);
        return allowed.has(unit);
      });
    } else if (activeRegion) {
      const ids = new Set(getEventsForTerritoryUnit(events, activeRegion.unit).map((e) => e.id));
      base = base.filter((ev) => ids.has(ev.id));
    }

    if (resolvedProvince && !selectedCity) {
      const normProv = normalize(resolvedProvince);
      const provMatched = base.filter((ev) => normalize(eventMeta(ev.id)?.province ?? '') === normProv);
      base = provMatched;
    }

    if (selectedCity) {
      const normCity = normalize(selectedCity);
      base = base.filter((ev) => normalize(ev.city) === normCity);
    }

    if (selectedVenue) {
      const normVenue = normalize(selectedVenue);
      base = base.filter((ev) => normalize(ev.venue) === normVenue);
    }

    if (cityBounds && (level === 4 || level === 5)) {
      base = base.filter((ev) => {
        const coords = resolveReferentialVenueCoords(ev.city, ev.district, ev.venue);
        if (!coords) return true;
        return (
          coords.lat <= cityBounds.north &&
          coords.lat >= cityBounds.south &&
          coords.lng <= cityBounds.east &&
          coords.lng >= cityBounds.west
        );
      });
    }

    return base;
  }, [filteredGlobalPool, areaUnits, level, activeRegion, events, resolvedProvince, selectedCity, selectedVenue, cityBounds]);

  // Pool sin filtro de bounds para mantener todos los pines georreferenciados en la ciudad al explorar
  const cityAllEventsForMap = useMemo(() => {
    if (!activeRegion || !selectedCity) return [];
    const normCity = normalize(selectedCity);
    return filteredGlobalPool.filter((ev) => normalize(ev.city) === normCity);
  }, [filteredGlobalPool, activeRegion, selectedCity]);

  const cityVenues = useMemo(() => {
    if (!selectedCity || !activeRegion) return [];
    const byVenue = new Map<string, { venue: string; district: string; count: number }>();
    const cityPool = getEventsForTerritoryUnit(events, activeRegion.unit).filter(
      (ev) => normalize(ev.city) === normalize(selectedCity),
    );
    for (const ev of cityPool) {
      const prev = byVenue.get(ev.venue);
      if (prev) prev.count += 1;
      else byVenue.set(ev.venue, { venue: ev.venue, district: ev.district, count: 1 });
    }
    return [...byVenue.values()].sort((a, b) => b.count - a.count || a.venue.localeCompare(b.venue, 'es'));
  }, [events, activeRegion, selectedCity]);

  const hasActiveFilters = Boolean(query || genreFilter || dateFilter || priceFilter || areaUnits || cityBounds);

  return (
    <section
      className="w11-scene w14-scene w15-scene"
      data-scene-level={level}
      data-map-view={showCartographicMap ? 'cartographic' : 'territorial'}
      aria-labelledby="w11-scene-title"
    >
      <div className="wrap">
        {/* Breadcrumbs 5 niveles (Perú / Departamento / Provincia / Ciudad / Recinto -> Evento) + Geolocalización */}
        <div className="w13-scene__navbar">
          <nav className="w13-breadcrumbs" aria-label="Navegación geográfica progresiva">
            <button type="button" className={`w13-crumb ${level === 1 ? 'is-current' : ''}`} onClick={() => goTo('')}>
              Perú
            </button>
            {activeRegion && (
              <>
                <span aria-hidden="true">/</span>
                <button
                  type="button"
                  className={`w13-crumb ${level === 2 ? 'is-current' : ''}`}
                  onClick={() => goTo(activeRegion.unit)}
                >
                  {activeRegion.unit}
                </button>
              </>
            )}
            {resolvedProvince && activeRegion && (
              <>
                <span aria-hidden="true">/</span>
                <button
                  type="button"
                  className={`w13-crumb ${level === 3 ? 'is-current' : ''}`}
                  onClick={() => goTo(activeRegion.unit, resolvedProvince)}
                >
                  Prov. {resolvedProvince}
                </button>
              </>
            )}
            {selectedCity && activeRegion && (
              <>
                <span aria-hidden="true">/</span>
                <button
                  type="button"
                  className={`w13-crumb ${level === 4 ? 'is-current' : ''}`}
                  onClick={() => goTo(activeRegion.unit, resolvedProvince, selectedCity)}
                >
                  {selectedCity}
                </button>
              </>
            )}
            {selectedVenue && activeRegion && selectedCity && (
              <>
                <span aria-hidden="true">/</span>
                <span className="w13-crumb is-current">{publicLabel(selectedVenue)}</span>
              </>
            )}
          </nav>

          <div className="w13-scene__nav-actions">
            {level === 5 && activeRegion && selectedCity && (
              <button
                type="button"
                className="w12-ctrl-btn"
                onClick={() => goTo(activeRegion.unit, resolvedProvince, selectedCity)}
              >
                ← Volver a {selectedCity}
              </button>
            )}
            {level === 4 && activeRegion && (
              <button
                type="button"
                className="w12-ctrl-btn"
                onClick={() => goTo(activeRegion.unit, resolvedProvince)}
              >
                ← Prov. {resolvedProvince || activeRegion.unit}
              </button>
            )}
            {level === 3 && activeRegion && (
              <button type="button" className="w12-ctrl-btn" onClick={() => goTo(activeRegion.unit)}>
                ← {activeRegion.unit}
              </button>
            )}
            {level >= 2 && (
              <button type="button" className="w12-ctrl-btn" onClick={() => goTo('')}>
                ← Mapa nacional
              </button>
            )}
            <button
              type="button"
              className="btn btn--lime btn--sm w13-geo-btn"
              onClick={handleUseMyLocation}
              disabled={geoLoading}
            >
              <Icon name="pin" size={15} />
              {geoLoading ? 'Detectando…' : 'Usar mi ubicación'}
            </button>
          </div>
        </div>

        {geoResult && (
          <div
            className={`w13-geo-feedback ${geoResult.unit ? 'is-ok' : 'is-warn'}`}
            role="status"
            aria-live="polite"
          >
            <Icon name="pin" size={16} />
            <div>
              <strong>{geoResult.message}</strong>
              <p>Resolución territorial offline con polígonos INEI. No almacenamos ni enviamos coordenadas precisas.</p>
            </div>
            <button type="button" className="w13-geo-feedback__close" aria-label="Cerrar aviso" onClick={() => setGeoResult(null)}>
              ×
            </button>
          </div>
        )}

        {/* Barra de filtros horizontales compactos estilo Airbnb */}
        <div className="w14-filterbar" role="search" aria-label="Filtros compactos de Escena Local">
          <div className="w14-filterbar__search">
            <Icon name="search" size={16} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar departamento, provincia, ciudad, recinto o artista…"
              aria-label="Buscar eventos en Escena Local"
            />
          </div>

          <select
            className="w14-filterbar__select"
            aria-label="Filtrar por departamento o unidad territorial"
            value={selectedUnit}
            onChange={(e) => goTo(e.target.value)}
          >
            <option value="">Todo el Perú (26 unidades)</option>
            {TERRITORY_QUOTAS.map((q) => (
              <option key={q.id} value={q.unit}>
                {q.unit} ({countsByUnit[q.unit] ?? 0})
              </option>
            ))}
          </select>

          <select
            className="w14-filterbar__select"
            aria-label="Filtrar por fecha"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as DateBucket)}
          >
            <option value="">Cualquier fecha</option>
            <option value="14d">Próximos 14 días</option>
            <option value="30d">Próximos 30 días</option>
            <option value="later">Más de 30 días</option>
          </select>

          <select
            className="w14-filterbar__select"
            aria-label="Filtrar por precio"
            value={priceFilter}
            onChange={(e) => setPriceFilter(e.target.value as PriceBucket)}
          >
            <option value="">Cualquier precio</option>
            <option value="free">Ingreso libre (S/ 0)</option>
            <option value="up60">Hasta S/ 60</option>
            <option value="up120">Hasta S/ 120</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              className="w12-ctrl-btn"
              onClick={() => {
                setQuery('');
                setGenreFilter('');
                setDateFilter('');
                setPriceFilter('');
                setAreaUnits(null);
                setCityBounds(null);
              }}
            >
              Limpiar
            </button>
          )}
        </div>

        {/* Franja horizontal de categorías musicales */}
        <div className="w14-genres" role="group" aria-label="Filtrar por categoría musical">
          <button
            type="button"
            className={`w14-genre-chip ${genreFilter === '' ? 'is-on' : ''}`}
            aria-pressed={genreFilter === ''}
            onClick={() => setGenreFilter('')}
          >
            Todos
          </button>
          {GENRES.map((g) => (
            <button
              key={g.id}
              type="button"
              className={`w14-genre-chip ${genreFilter === g.id ? 'is-on' : ''}`}
              aria-pressed={genreFilter === g.id}
              onClick={() => setGenreFilter((cur) => (cur === g.id ? '' : g.id))}
            >
              {g.label}
            </button>
          ))}
        </div>

        {/* Cabecera visual de Nivel 2 (Departamento) con fotografía panorámica propia sin exponer códigos internos */}
        {level === 2 && activeRegion && (
          <header className="w13-dept-hero w14-dept-hero" data-ubigeo={activeRegion.code}>
            <img
              src={REGION_PANORAMAS[activeRegion.id]?.src ?? activeRegion.panorama}
              alt=""
              className="w13-dept-hero__img"
            />
            <div className="w13-dept-hero__scrim" aria-hidden="true" />
            <div className="w13-dept-hero__content">
              <p className="w12-eyebrow">
                {activeRegion.macro} · EXPLORACIÓN REGIONAL
              </p>
              <h1 id="w11-scene-title" className="w13-dept-hero__title">
                {activeRegion.unit.toUpperCase()}
              </h1>
              <p className="w13-dept-hero__tagline">{activeRegion.tagline}</p>
              <p className="w13-dept-hero__copy">{activeRegion.culturalNote}</p>
              <div className="w13-dept-hero__stats">
                <span><strong>{visibleEvents.length}</strong> eventos DEMO</span>
                <span><strong>{activeRegion.provinces.length}</strong> {activeRegion.provinces.length === 1 ? 'provincia' : 'provincias'}</span>
                <span><strong>{deptCities.length}</strong> {deptCities.length === 1 ? 'ciudad activa' : 'ciudades activas'}</span>
              </div>
            </div>
          </header>
        )}

        {/* Split-view principal inspirado en Airbnb: Escritorio simultáneo / Móvil con mapa superior + panel inferior expandible */}
        <div className={`w14-airbnb-split ${showCartographicMap ? 'is-carto-active' : ''}`}>
          <div className={`w14-airbnb-list-col ${showCartographicMap ? 'w16-mobile-sheet' : ''} ${!mobileSheetExpanded && showCartographicMap ? 'is-collapsed' : ''}`}>
            {showCartographicMap && (
              <div className="w16-mobile-sheet__handle">
                <button
                  type="button"
                  className="w16-mobile-sheet__toggle"
                  aria-expanded={mobileSheetExpanded}
                  onClick={() => setMobileSheetExpanded((v) => !v)}
                >
                  <span className="w16-mobile-sheet__bar" aria-hidden="true" />
                  <strong>
                    {visibleEvents.length} {visibleEvents.length === 1 ? 'evento DEMO' : 'eventos DEMO'} en {selectedCity}
                  </strong>
                  <span>{mobileSheetExpanded ? 'Minimizar lista' : 'Ver lista'}</span>
                </button>
              </div>
            )}
            {level === 1 && (
              <div className="w14-level-head">
                <p className="w12-eyebrow">
                  {areaUnits
                    ? `ZONA VISIBLE DEL MAPA · ${areaUnits.length} UNIDADES TERRITORIALES`
                    : 'NIVEL 1 · PERÚ (24 DEPARTAMENTOS Y CALLAO · 26 UNIDADES INTERNAS)'}
                </p>
                <h1 id="w11-scene-title" className="w14-level-title">
                  {visibleEvents.length} eventos DEMO {areaUnits ? 'en esta zona' : 'en todo el Perú'}
                </h1>
              </div>
            )}

            {level === 2 && activeRegion && (
              <div className="w14-subnav-box">
                <div className="w14-subnav-box__head">
                  <strong>Provincias y ciudades en {activeRegion.unit} (Nivel 3 → Nivel 4)</strong>
                  <small>Selecciona una provincia en el mapa o entra directo a una ciudad con vista cartográfica</small>
                </div>
                <div className="w13-dept-cities__row">
                  {deptCities.map((c) => (
                    <button
                      key={`${c.city}-${c.ubigeo}`}
                      type="button"
                      className="w12-ctrl-btn"
                      onClick={() => goTo(activeRegion.unit, c.province, c.city)}
                    >
                      {c.city} · Prov. {c.province} ({countsByCity[c.city] ?? c.count}) →
                    </button>
                  ))}
                </div>
                <details className="w14-provs-disclosure">
                  <summary>
                    Ver las {activeRegion.provinces.length} provincias verificadas INEI de {activeRegion.unit}
                  </summary>
                  <div className="w13-provs__chips">
                    {activeRegion.provinces.map((p) => (
                      <button
                        key={p}
                        type="button"
                        className="w13-prov-chip"
                        onClick={() => goTo(activeRegion.unit, p)}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </details>
              </div>
            )}

            {level === 3 && activeRegion && (
              <div className="w14-subnav-box" data-ubigeo={activeRegion.code}>
                <div className="w14-level-head">
                  <p className="w12-eyebrow">
                    PROVINCIA · {activeRegion.unit.toUpperCase()}
                  </p>
                  <h1 id="w11-scene-title" className="w14-level-title">
                    Provincia de <em>{resolvedProvince}</em> · {visibleEvents.length} eventos DEMO
                  </h1>
                </div>
                {provinceCities.length > 0 ? (
                  <div className="w13-dept-cities__row">
                    {provinceCities.map((c) => (
                      <button
                        key={`${c.city}-${c.ubigeo}`}
                        type="button"
                        className="btn btn--accent btn--sm"
                        onClick={() => goTo(activeRegion.unit, resolvedProvince, c.city)}
                      >
                        <Icon name="pin" size={14} /> Explorar {c.city} en mapa cartográfico ({countsByCity[c.city] ?? c.count}) →
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="w14-venue-card__note">
                    Esta provincia INEI no registra eventos DEMO en el lote actual. Selecciona otra provincia en el mapa o vuelve a {activeRegion.unit}.
                  </p>
                )}
              </div>
            )}

            {level === 4 && activeRegion && (
              <div className="w14-subnav-box">
                <div className="w14-level-head">
                  <p className="w12-eyebrow">
                    NIVEL 4 · CIUDAD · PROV. {resolvedProvince.toUpperCase()} · {activeRegion.unit.toUpperCase()}
                  </p>
                  <h1 id="w11-scene-title" className="w14-level-title">
                    {selectedCity} · <em>{visibleEvents.length} eventos DEMO</em>
                  </h1>
                </div>
                {cityVenues.length > 0 && (
                  <div className="w13-dept-cities__row">
                    {cityVenues.map((v) => (
                      <button
                        key={v.venue}
                        type="button"
                        className={`w12-ctrl-btn ${highlightedVenue === v.venue ? 'is-on' : ''}`}
                        onMouseEnter={() => setHighlightedVenue(v.venue)}
                        onMouseLeave={() => setHighlightedVenue(null)}
                        onClick={() => goTo(activeRegion.unit, resolvedProvince, selectedCity, v.venue)}
                      >
                        <Icon name="pin" size={13} /> {publicLabel(v.venue)} ({v.count})
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {level === 5 && activeRegion && (
              <header className="w14-venue-card" data-ubigeo={activeRegion.code}>
                <p className="w12-eyebrow">RECINTO REFERENCIAL DEMO</p>
                <h1 id="w11-scene-title" className="w14-level-title">
                  {publicLabel(selectedVenue)}
                </h1>
                <p>
                  {selectedCity}, Prov. {resolvedProvince}, {activeRegion.unit} ·{' '}
                  <strong>{visibleEvents.length} eventos programados DEMO</strong>.
                </p>
                <span className="w14-venue-card__note">
                  Marcador georreferenciado sobre el centro urbano/distrital de referencia DEMO. No inventa una dirección real de calle; las indicaciones externas se activan solo con coordenadas verificadas.
                </span>
              </header>
            )}

            {/* Grilla de tarjetas de eventos sincronizadas bidireccionalmente con el mapa */}
            <div className="w14-airbnb-cards">
              {visibleEvents.slice(0, 24).map((ev) => {
                const price = minPrice(ev);
                const meta = eventMeta(ev.id);
                const unitName = meta?.territoryUnit ?? (ev.city === 'Lima' ? 'Lima Metropolitana' : ev.city);
                const provName = meta?.province ?? '';
                const isMapSynced = highlightedVenue === ev.venue;

                return (
                  <article
                    key={ev.id}
                    className={`w14-event-card ${isMapSynced ? 'is-map-hovered' : ''}`}
                    onMouseEnter={() => {
                      setHighlightedUnit(unitName);
                      setHighlightedEventId(ev.id);
                      setHighlightedVenue(ev.venue);
                    }}
                    onMouseLeave={() => {
                      setHighlightedUnit(null);
                      setHighlightedEventId(null);
                      setHighlightedVenue(null);
                    }}
                  >
                    <Link to={`/eventos/${ev.slug}`} className="w14-event-card__media">
                      <img src={ev.image.photography?.src ?? ev.image.photo} alt={ev.title} loading="lazy" />
                      <span className="w14-event-card__genre">{genreLabel(ev.genre)}</span>
                      <span className="w14-event-card__price">
                        {price === 0 ? 'Libre' : formatPrice(price)}
                      </span>
                    </Link>

                    <div className="w14-event-card__body">
                      <div className="w14-event-card__top">
                        <button
                          type="button"
                          className="w14-event-card__loc"
                          onClick={() => goTo(unitName, provName, ev.city)}
                        >
                          {ev.city} · {unitName}
                        </button>
                        <span>{dateLabel(ev)}</span>
                      </div>

                      <h3>
                        <Link to={`/eventos/${ev.slug}`}>{publicLabel(ev.title)}</Link>
                      </h3>
                      <p className="w14-event-card__artist">{publicLabel(ev.artist)}</p>

                      <div className="w14-event-card__foot">
                        <button
                          type="button"
                          className="w14-event-card__venue"
                          onClick={() => goTo(unitName, provName, ev.city, ev.venue)}
                        >
                          <Icon name="pin" size={13} /> {publicLabel(ev.venue)}
                        </button>
                        <Link to={`/eventos/${ev.slug}`} className="w14-event-card__cta">
                          Ver ficha →
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {visibleEvents.length === 0 && (
              <div className="w12-empty-state">
                <p>No encontramos eventos DEMO con los filtros y zona visibles actuales.</p>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => {
                    setQuery('');
                    setGenreFilter('');
                    setDateFilter('');
                    setPriceFilter('');
                    setAreaUnits(null);
                    setCityBounds(null);
                  }}
                >
                  Restablecer vista y filtros
                </button>
              </div>
            )}

            {visibleEvents.length > 24 && (
              <p className="w12-scene-more">
                Mostrando 24 de {visibleEvents.length} eventos DEMO. Acota por departamento, provincia, ciudad o zona del mapa para afinar resultados.
              </p>
            )}
          </div>

          {/* Mapa pegajoso derecho con transición fluida: Territorial (Niveles 1–3) -> Cartográfico Ciudad/Recinto (Niveles 4–5) */}
          <aside className="w14-airbnb-map-col" aria-label="Mapa interactivo sincronizado">
            <div className="w15-map-transition" key={showCartographicMap ? `carto-${selectedCity}` : 'territorial'}>
              {showCartographicMap && activeRegion ? (
                <Suspense fallback={<div className="w14-map-skeleton">Cargando vista cartográfica de {selectedCity}…</div>}>
                  <CartographicCityMap
                    unit={activeRegion.unit}
                    province={resolvedProvince || activeRegion.unit}
                    city={selectedCity}
                    selectedVenue={selectedVenue}
                    events={cityAllEventsForMap}
                    highlightedEventId={highlightedEventId}
                    highlightedVenue={highlightedVenue}
                    boundsFilterActive={Boolean(cityBounds)}
                    onHoverVenue={(v) => setHighlightedVenue(v)}
                    onSelectVenue={(v) => goTo(activeRegion.unit, resolvedProvince, selectedCity, v)}
                    onSearchInBounds={(b) => setCityBounds(b)}
                    onClearBounds={() => setCityBounds(null)}
                    onBackToTerritorial={() => setForceTerritorial(true)}
                  />
                </Suspense>
              ) : (
                <>
                  {forceTerritorial && selectedCity && (
                    <div className="w15-map-switch-banner">
                      <span>Estás viendo el mapa territorial de {activeRegion?.unit}.</span>
                      <button type="button" className="w12-ctrl-btn" onClick={() => setForceTerritorial(false)}>
                        Volver a mapa de {selectedCity} →
                      </button>
                    </div>
                  )}
                  <PeruInteractiveMap
                    selectedUnit={selectedUnit}
                    selectedProvince={resolvedProvince}
                    selectedCity={selectedCity}
                    highlightedUnit={highlightedUnit}
                    countsByUnit={countsByUnit}
                    countsByCity={countsByCity}
                    onSelectUnit={(unit) => goTo(unit)}
                    onSelectProvince={(unit, prov, firstCity) => {
                      if (firstCity) goTo(unit, prov, firstCity);
                      else goTo(unit, prov);
                    }}
                    onSelectCity={(unit, city) => {
                      const quota = TERRITORY_QUOTAS.find((q) => q.unit === unit);
                      const prov = quota?.cities.find((c) => normalize(c.city) === normalize(city))?.province ?? '';
                      goTo(unit, prov, city);
                    }}
                    onSearchInArea={(units) => {
                      setSelectedUnit('');
                      setSelectedProvince('');
                      setSelectedCity('');
                      setSelectedVenue('');
                      setAreaUnits(units);
                    }}
                    areaFilterActive={Boolean(areaUnits)}
                    onClearAreaFilter={() => setAreaUnits(null)}
                  />
                </>
              )}
            </div>
          </aside>
        </div>
      </div>
    </section>
  );
}
