import { useMemo, useState } from 'react';
import {
  partitionTerritorialDirectory,
  type TerritorialDirectoryEntry,
} from '../data/territorial-directory';
import {
  getAllCatalogCities,
  getEventsForTerritoryUnit,
  getTerritoryUnitSummaries,
} from '../data/peru-territory';
import { DEFAULT_FILTERS, serializeFilters, upcoming } from '../lib/filters';
import { useStore } from '../lib/store';
import { Link } from '../router';
import { Icon } from './Icon';
import { TerritorialPanoramaStrip } from './TerritorialPanoramaStrip';

export function CityStripsSection() {
  const { events: catalog, now, globalCity, setGlobalCity } = useStore();
  const events = useMemo(() => upcoming(catalog, now), [catalog, now]);

  const allCities = useMemo(() => getAllCatalogCities(events), [events]);
  const allUnits = useMemo(() => getTerritoryUnitSummaries(events), [events]);
  const { featured, remaining } = useMemo(
    () => partitionTerritorialDirectory(allUnits, globalCity),
    [allUnits, globalCity],
  );

  // Abrir inicialmente la primera franja destacada que tenga eventos reales publicados
  const [expandedUnitId, setExpandedUnitId] = useState<string | null>(() => {
    const withEvents = featured.find((f) => f.eventCount > 0);
    return withEvents?.unitId ?? featured[0]?.unitId ?? null;
  });
  const [showMoreDestinations, setShowMoreDestinations] = useState(false);

  const remainingIdSet = useMemo(
    () => new Set(remaining.map((entry) => entry.unitId)),
    [remaining],
  );

  const handleToggleDirectory = () => {
    setShowMoreDestinations((prev) => {
      const next = !prev;
      if (!next && expandedUnitId && remainingIdSet.has(expandedUnitId)) {
        setExpandedUnitId(null);
      }
      return next;
    });
  };

  const renderStrip = (
    entry: TerritorialDirectoryEntry,
    idx: number,
    options: { eagerImage: boolean; tabDisabled: boolean },
  ) => {
    const isOpen = expandedUnitId === entry.unitId;
    const isLocatedFirst =
      entry.group === 'featured' &&
      idx === 0 &&
      Boolean(globalCity) &&
      globalCity.toUpperCase() !== 'TODAS';
    const previewEvents = isOpen
      ? getEventsForTerritoryUnit(events, entry.territoryUnit).slice(0, 4)
      : [];
    const cityCount = allCities.find(city => city.territoryUnit === entry.territoryUnit && city.city === entry.primaryCity)?.count ?? 0;
    const catalogQuery = cityCount ? serializeFilters({ ...DEFAULT_FILTERS, city: entry.primaryCity }) : '';
    const catalogCtaLabel = cityCount
      ? `Ver cartelera de ${entry.primaryCity} (${cityCount})`
      : `Ver catálogo completo (${events.length})`;
    const sceneHref =
      entry.group === 'featured'
        ? `/escena-local?region=${encodeURIComponent(entry.territoryUnit)}&province=${encodeURIComponent(entry.primaryProvince)}&city=${encodeURIComponent(entry.primaryCity)}`
        : `/escena-local?region=${encodeURIComponent(entry.territoryUnit)}`;

    return (
      <TerritorialPanoramaStrip
        key={entry.unitId}
        id={entry.unitId}
        unitId={entry.unitId}
        group={entry.group}
        title={entry.title}
        kicker={`${entry.kicker}${isLocatedFirst ? ' · TU UBICACIÓN' : ''}`}
        subtitle={entry.subtitle}
        image={entry.image}
        imagePosition={entry.imagePosition}
        imageLoading={options.eagerImage ? 'eager' : 'lazy'}
        eventCount={entry.eventCount}
        ubigeoCode={entry.ubigeo}
        territoryUnit={entry.territoryUnit}
        isOpen={isOpen}
        tabDisabled={options.tabDisabled}
        onToggle={() => {
          setExpandedUnitId((cur) => (cur === entry.unitId ? null : entry.unitId));
          setGlobalCity(entry.primaryCity);
        }}
        previewEvents={previewEvents}
        cities={entry.cities}
        catalogHref={`/eventos${catalogQuery}`}
        catalogCtaLabel={catalogCtaLabel}
        sceneHref={sceneHref}
        sceneCtaLabel={`Explorar ${entry.title} en Escena Local`}
      />
    );
  };

  return (
    <section id="ciudades" className="w12-cities" aria-labelledby="w12-cities-title">
      <div className="wrap w12-cities__head">
        <div>
          <p className="w12-eyebrow">
            EXPLORACIÓN TERRITORIAL · 24 DEPARTAMENTOS Y CALLAO
            {allCities.length > 0 ? ` · ${allCities.length} ${allCities.length === 1 ? 'CIUDAD ACTIVA' : 'CIUDADES ACTIVAS'}` : ''}
          </p>
          <h2 id="w12-cities-title" className="w12-section-title">
            Cada ciudad tiene <em>su ritmo.</em>
          </h2>
        </div>
        <Link to="/eventos" className="w12-cities__all">
          Explorar catálogo completo ({events.length}) <Icon name="arrow-right" size={17} />
        </Link>
      </div>

      {/* Directorio territorial panorámico unificado: 6 destinos destacados + 20 restantes como continuación natural */}
      <div
        className="w12-strips w16-unified-dir"
        role="list"
        aria-label="Directorio territorial panorámico del Perú"
        data-directory-expanded={showMoreDestinations ? 'true' : 'false'}
      >
        {featured.map((entry, idx) =>
          renderStrip(entry, idx, { eagerImage: idx < 2, tabDisabled: false }),
        )}

        <div
          id="w16-more-destinations"
          className={`w16-more-region ${showMoreDestinations ? 'is-expanded' : ''}`}
          aria-hidden={!showMoreDestinations}
        >
          <div className="w16-more-region__inner">
            <div className="w16-more-region__list">
              {remaining.map((entry, idx) =>
                renderStrip(entry, idx, {
                  eagerImage: false,
                  tabDisabled: !showMoreDestinations,
                }),
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="wrap w16-dir-toggle-wrap">
        <button
          type="button"
          className={`w16-dir-toggle ${showMoreDestinations ? 'is-expanded' : ''}`}
          aria-expanded={showMoreDestinations}
          aria-controls="w16-more-destinations"
          onClick={handleToggleDirectory}
        >
          <span>
            {showMoreDestinations
              ? 'Mostrar menos destinos'
              : 'Descubre más destinos del Perú'}
          </span>
          <svg
            className="w16-dir-toggle__chevron"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      </div>
    </section>
  );
}
