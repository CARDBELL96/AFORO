import { lazy, Suspense, useMemo, useState } from 'react';
import { resolveEventTerritory, TERRITORY_QUOTAS } from '../data/peru-territory';
import { coreEnabled } from '../lib/commerce/core-client';
import { Link, navigate } from '../router';
import { CinematicHero } from '../components/CinematicHero';
import { CityStripsSection } from '../components/CityStripsSection';
import { FeaturedCarouselSection } from '../components/FeaturedCarouselSection';
import { Icon } from '../components/Icon';
import { Marquee } from '../components/Marquee';
import { saveLocationPreference } from '../lib/location-pref';
import type { GeoResolution } from '../lib/geolocation';
import { useDocumentTitle } from '../lib/hooks';
import { upcoming } from '../lib/filters';
import { useStore } from '../lib/store';

// Carga diferida del mapa SVG y sus geometrías para mantener el bundle inicial ligero
const LazyPeruMap = lazy(() =>
  import('../components/PeruInteractiveMap').then((m) => ({ default: m.PeruInteractiveMap })),
);

export function Home() {
  useDocumentTitle('AFORO — El pulso de lo que vivimos');

  return (
    <>
      <CinematicHero />
      <FeaturedCarouselSection />
      <CityStripsSection />
      <LocalScenePreviewSection />
      <Closing />
    </>
  );
}

function LocalScenePreviewSection() {
  const { events, now, globalCity, setGlobalCity } = useStore();
  const [geoBusy, setGeoBusy] = useState(false);
  const [geoNotice, setGeoNotice] = useState<GeoResolution | null>(null);

  const countsByUnit = useMemo(() => {
    const map: Record<string, number> = {};
    for (const q of TERRITORY_QUOTAS) map[q.unit] = 0;
    for (const ev of upcoming(events, now)) {
      const meta = resolveEventTerritory(ev);
      map[meta.territoryUnit] = (map[meta.territoryUnit] ?? 0) + 1;
    }
    return map;
  }, [events, now]);

  const highlightedUnit = useMemo(() => {
    if (!globalCity || globalCity.toUpperCase() === 'TODAS') return 'Lima Metropolitana';
    if (globalCity === 'Lima') return 'Lima Metropolitana';
    return (
      TERRITORY_QUOTAS.find(
        (q) => q.unit === globalCity || q.department === globalCity || q.cities.some((c) => c.city === globalCity),
      )?.unit ?? 'Lima Metropolitana'
    );
  }, [globalCity]);

  const handleLocate = async () => {
    setGeoBusy(true);
    setGeoNotice(null);
    const { requestUserTerritory } = await import('../lib/geolocation');
    const res = await requestUserTerritory();
    setGeoBusy(false);
    setGeoNotice(res);

    if (res.unit) {
      const targetCity = res.status === 'resolved_city' && res.city ? res.city : '';
      saveLocationPreference({ unit: res.unit, city: targetCity || undefined, source: 'geolocation' });
      setGlobalCity(targetCity || res.unit);
      const params = new URLSearchParams({ region: res.unit });
      if (targetCity) params.set('city', targetCity);
      navigate(`/escena-local?${params.toString()}`);
    }
  };

  return (
    <section id="escena-local-preview" className="w12-peru-preview" aria-labelledby="w12-peru-title">
      <div className="wrap">
        <div className="w12-peru-preview__grid">
          <div className="w12-peru-preview__copy">
            <p className="w12-eyebrow">ESCENA LOCAL · 24 DEPARTAMENTOS + CALLAO</p>
            <h2 id="w12-peru-title" className="w12-section-title">
              Tu próxima gran noche está <em>más cerca</em> de lo que imaginas.
            </h2>
            <p className="w12-peru-preview__lede">
              Explora el Perú progresivamente desde el mapa nacional hasta departamentos, provincias, ciudades y recintos, o autoriza tu ubicación voluntariamente sin guardar coordenadas precisas.
            </p>

            <div className="w12-peru-preview__stats">
              <div>
                <strong>24 + 1</strong>
                <span>Departamentos y Callao (26 unidades internas)</span>
              </div>
              <div>
                <strong>{events.length}</strong>
                <span>{coreEnabled ? 'Eventos en cartelera activa' : 'Eventos en cartelera DEMO'}</span>
              </div>
              <div>
                <strong>5 niveles</strong>
                <span>Perú › Dpto. › Ciudad › Recinto › Evento</span>
              </div>
            </div>

            <div className="w12-peru-preview__actions">
              <button
                type="button"
                className="btn w13-geo-card__cta btn--lg"
                onClick={() => void handleLocate()}
                disabled={geoBusy}
              >
                <Icon name="pin" size={18} />
                {geoBusy ? 'Detectando ubicación…' : 'Usar mi ubicación'}
              </button>
              <Link to="/escena-local" className="btn btn--accent btn--lg">
                Descubrir Escena Local <Icon name="arrow-right" size={19} />
              </Link>
            </div>

            {geoNotice && (
              <div
                className={`w13-geo-banner ${geoNotice.status === 'resolved_city' ? 'is-ok' : 'is-warn'}`}
                role="status"
                aria-live="polite"
                style={{ marginTop: '1rem' }}
              >
                <div>
                  <strong>{geoNotice.status === 'outside_peru' ? 'Fuera del Perú' : 'Ubicación'}</strong>
                  <p>{geoNotice.message}</p>
                </div>
                <Link to="/escena-local" className="w12-ctrl-btn">
                  Elegir manualmente
                </Link>
              </div>
            )}
          </div>

          <div className="w12-peru-preview__map">
            <Suspense
              fallback={
                <div className="w14-map-skeleton" role="status">
                  Cargando mapa territorial verificado…
                </div>
              }
            >
              <LazyPeruMap
                compact
                selectedUnit={highlightedUnit}
                countsByUnit={countsByUnit}
                onSelectUnit={(unit) => {
                  navigate(`/escena-local?region=${encodeURIComponent(unit || highlightedUnit)}`);
                }}
              />
            </Suspense>
          </div>
        </div>
      </div>
    </section>
  );
}

function Closing() {
  const { events, now, setTicketsOpen, tickets } = useStore();
  const total = upcoming(events, now).length || events.length;
  const words = ['LIMA', 'AYACUCHO', 'CUSCO', 'AREQUIPA', 'TRUJILLO', 'IQUITOS', 'PUNO', 'CALLAO', 'PIURA'].flatMap(
    (c) => [c, '✺'],
  );

  return (
    <section className="closing w12-closing">
      <div className="closing__marquee" aria-hidden="true">
        <Marquee items={words} seconds={44} />
      </div>
      <div className="wrap closing__body">
        <p className="eyebrow eyebrow--lime">
          {coreEnabled ? 'AFORO WEB 2.0 · CARTELERA CONECTADA A API CORE' : 'AFORO WEB 2.0 · CATÁLOGO ACADÉMICO DEMO'}
        </p>
        <h2 className="closing__title">
          Tu próxima experiencia
          <br />
          <span>comienza aquí.</span>
        </h2>
        <div className="closing__cta">
          <Link to="/eventos" className="btn btn--accent btn--lg">
            Ver los {total} eventos <Icon name="arrow-right" size={20} />
          </Link>
          <button
            type="button"
            className="btn btn--outline btn--lg"
            onClick={() => setTicketsOpen(true)}
          >
            <Icon name="ticket" size={18} /> Abrir Wallet ({tickets.length})
          </button>
        </div>
      </div>
    </section>
  );
}
