import { useMemo, useState } from 'react';
import {
  partitionTerritorialDirectory,
  type TerritorialDirectoryEntry,
} from '../data/territorial-directory';
import {
  getAllCatalogCities,
  getEventsForTerritoryUnit,
  getTerritoryUnitSummaries,
} from '../data/web11-catalog';
import { DEFAULT_FILTERS, serializeFilters } from '../lib/filters';
import { useStore } from '../lib/store';
import { Link } from '../router';
import { Icon } from './Icon';
import { TerritorialPanoramaStrip } from './TerritorialPanoramaStrip';

export function CityStripsSection() {
  const { events, globalCity, setGlobalCity } = useStore();

  const allCities = useMemo(() => getAllCatalogCities(events), [events]);
  const allUnits = useMemo(() => getTerritoryUnitSummaries(events), [events]);
  const { featured, remaining } = useMemo(
    () => partitionTerritorialDirectory(allUnits, globalCity),
    [allUnits, globalCity],
  );

  const [expandedUnitId, setExpandedUnitId] = useState<string | null>(
    () => featured[0]?.unitId ?? 'ayacucho',
  );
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
    const catalogQuery = serializeFilters({ ...DEFAULT_FILTERS, city: entry.primaryCity });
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
        catalogCtaLabel={`Ver toda la cartelera de ${entry.title} (${entry.eventCount})`}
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
            EXPLORACIÓN TERRITORIAL · 24 DEPARTAMENTOS Y CALLAO · {allCities.length} CIUDADES EN TODO EL PERÚ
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
        aria-label="Directorio territorial panorámico del Perú con eventos DEMO disponibles"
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
