import { useEffect, useMemo, useState, type KeyboardEvent } from 'react';
import CircularCarousel from '../../vendor/react-bits/CircularCarousel';
import { getTrendingEvents, TERRITORY_QUOTAS } from '../data/web11-catalog';
import { genreLabel, minPrice } from '../lib/filters';
import { dateLabel, formatPrice, formatTime } from '../lib/format';
import { publicLabel } from '../lib/presentation';
import { useStore } from '../lib/store';
import { Link, navigate } from '../router';
import { Icon } from './Icon';

export type PublicCarouselPreset = 'cylinder' | 'orbit' | 'panorama';

export const CAROUSEL_PRESET_STORAGE_KEY = 'aforo-web-carousel-preset';

export const PUBLIC_CAROUSEL_PRESETS: readonly {
  id: PublicCarouselPreset;
  label: string;
  hint: string;
}[] = [
  { id: 'cylinder', label: 'Cylinder', hint: 'Cilindro 3D curvo' },
  { id: 'orbit', label: 'Orbit', hint: 'Afiches girando alrededor de un eje' },
  { id: 'panorama', label: 'Panorama', hint: 'Galería panorámica envolvente' },
];

/**
 * Normaliza y migra preferencias persistidas del carrusel.
 * Si existe una preferencia histórica 'wheel' (o valor desconocido), migra silenciosamente a 'cylinder' sin errores.
 */
export function normalizeCarouselPreset(raw: unknown): PublicCarouselPreset {
  if (raw === 'cylinder' || raw === 'orbit' || raw === 'panorama') return raw;
  return 'cylinder';
}

function readPersistedPreset(): PublicCarouselPreset {
  if (typeof window === 'undefined') return 'cylinder';
  try {
    const raw = window.localStorage.getItem(CAROUSEL_PRESET_STORAGE_KEY);
    const normalized = normalizeCarouselPreset(raw);
    if (raw && raw !== normalized) {
      window.localStorage.setItem(CAROUSEL_PRESET_STORAGE_KEY, normalized);
    }
    return normalized;
  } catch {
    return 'cylinder';
  }
}

function savePersistedPreset(preset: PublicCarouselPreset) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CAROUSEL_PRESET_STORAGE_KEY, preset);
  } catch {
    // Modo privado o almacenamiento deshabilitado: continuar en memoria sin fallo
  }
}

function resolveUnitFromGlobal(globalCity: string): string | null {
  if (!globalCity || globalCity.toUpperCase() === 'TODAS') return null;
  const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const target = norm(globalCity);
  const direct = TERRITORY_QUOTAS.find(
    (q) =>
      norm(q.unit) === target ||
      norm(q.department) === target ||
      q.cities.some((c) => norm(c.city) === target),
  );
  return direct ? direct.unit : null;
}

export function FeaturedCarouselSection() {
  const { events, globalCity, setGlobalCity } = useStore();
  const [scope, setScope] = useState<'local' | 'national'>('local');
  const [selectedUnit, setSelectedUnit] = useState<string>(
    () => resolveUnitFromGlobal(globalCity) ?? 'Ayacucho',
  );
  const [preset, setPreset] = useState<PublicCarouselPreset>(() => readPersistedPreset());
  const [activeIndex, setActiveIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [listMode, setListMode] = useState(false);
  const [viewportWidth, setViewportWidth] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth : 1440,
  );
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setReduced(mq.matches);
    const syncSize = () => setViewportWidth(window.innerWidth);
    mq.addEventListener('change', syncMotion);
    window.addEventListener('resize', syncSize, { passive: true });
    return () => {
      mq.removeEventListener('change', syncMotion);
      window.removeEventListener('resize', syncSize);
    };
  }, []);

  useEffect(() => {
    const resolved = resolveUnitFromGlobal(globalCity);
    if (resolved) setSelectedUnit(resolved);
  }, [globalCity]);

  const selectPreset = (next: PublicCarouselPreset) => {
    setPreset(next);
    savePersistedPreset(next);
  };

  const curated = useMemo(
    () => getTrendingEvents(events, scope, selectedUnit),
    [events, scope, selectedUnit],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [scope, selectedUnit, preset]);

  const items = useMemo(
    () =>
      curated.map((ev) => ({
        src: ev.image.photography?.portrait ?? ev.image.photo,
        alt: `${ev.title} — ${ev.city}`,
        title: ev.title,
        subtitle: `${genreLabel(ev.genre)} · ${ev.city}`,
      })),
    [curated],
  );

  const safeIndex = Math.min(activeIndex, Math.max(0, curated.length - 1));
  const active = curated[safeIndex] ?? curated[0];
  if (!active) return null;

  const price = minPrice(active);
  const showCarousel = !reduced && !listMode && items.length >= 3;

  // Proporciones amplias para aprovechar bien el escenario en los 3 presets (Cylinder, Orbit, Panorama)
  const baseWidth = viewportWidth < 520 ? 192 : viewportWidth < 960 ? 242 : 284;
  const cardWidth =
    preset === 'orbit'
      ? Math.round(baseWidth * 0.88)
      : preset === 'panorama'
        ? Math.round(baseWidth * 1.08)
        : baseWidth;

  const carouselKey = `${preset}-${scope}-${selectedUnit}-${cardWidth}-${items.length}`;

  const handleSelectUnit = (nextUnit: string) => {
    setSelectedUnit(nextUnit);
    setScope('local');
    const quota = TERRITORY_QUOTAS.find((q) => q.unit === nextUnit);
    setGlobalCity(quota?.cities[0]?.city ?? nextUnit);
  };

  const handlePresetKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const idx = PUBLIC_CAROUSEL_PRESETS.findIndex((p) => p.id === preset);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      selectPreset(PUBLIC_CAROUSEL_PRESETS[(idx + 1) % PUBLIC_CAROUSEL_PRESETS.length]!.id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      selectPreset(
        PUBLIC_CAROUSEL_PRESETS[(idx - 1 + PUBLIC_CAROUSEL_PRESETS.length) % PUBLIC_CAROUSEL_PRESETS.length]!.id,
      );
    }
  };

  return (
    <section
      id="tendencia"
      className="w12-trending w15-trending"
      data-carousel-preset={preset}
      aria-labelledby="w12-trending-title"
    >
      <div className="wrap">
        <header className="w12-trending__head">
          <div>
            <p className="w12-eyebrow">
              SELECCIÓN EDITORIAL DEMO · {curated.length} {curated.length === 1 ? 'EVENTO ÚNICO' : 'EVENTOS ÚNICOS'} (MÁX. 10)
            </p>
            <h2 id="w12-trending-title" className="w12-section-title">
              En tendencia <em>cerca de ti</em>
            </h2>
          </div>

          <div className="w12-trending__toolbar">
            <div className="w12-scope" role="group" aria-label="Alcance territorial de destacados">
              <button
                type="button"
                className="w12-scope__btn"
                aria-pressed={scope === 'local'}
                onClick={() => setScope('local')}
              >
                <Icon name="pin" size={14} /> Cerca de ti
              </button>
              <button
                type="button"
                className="w12-scope__btn"
                aria-pressed={scope === 'national'}
                onClick={() => setScope('national')}
              >
                Nacional
              </button>
            </div>

            {scope === 'local' && (
              <label className="w12-loc-select">
                <span className="sr-only">Seleccionar territorio</span>
                <select
                  aria-label="Ubicación para destacados locales"
                  value={selectedUnit}
                  onChange={(e) => handleSelectUnit(e.target.value)}
                >
                  {TERRITORY_QUOTAS.map((q) => (
                    <option key={q.id} value={q.unit}>
                      {q.unit}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {/* Selector visual compacto: únicamente Cylinder, Orbit y Panorama (Wheel eliminado) */}
            <div
              className="w15-presets"
              role="group"
              aria-label="Modo visual del carrusel CircularCarousel"
              onKeyDown={handlePresetKeyDown}
            >
              {PUBLIC_CAROUSEL_PRESETS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`w15-presets__btn ${preset === opt.id ? 'is-on' : ''}`}
                  aria-pressed={preset === opt.id}
                  title={opt.hint}
                  disabled={!showCarousel}
                  onClick={() => selectPreset(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="w12-ctrl-btn"
              disabled={!showCarousel}
              aria-pressed={playing && showCarousel}
              onClick={() => setPlaying((p) => !p)}
            >
              {playing && showCarousel ? '❚❚ Pausar' : '▶ Girar'}
            </button>

            <button
              type="button"
              className="w12-ctrl-btn"
              disabled={reduced}
              aria-pressed={listMode || reduced}
              onClick={() => setListMode((l) => !l)}
            >
              {listMode || reduced ? 'Vista lista' : 'Lista'}
            </button>
          </div>
        </header>
      </div>

      <div className="w12-trending__bleed">
        {showCarousel ? (
          <div className={`w12-trending__stage w15-trending__stage--${preset}`}>
            <CircularCarousel
              key={carouselKey}
              items={items}
              preset={preset}
              intro="rise"
              cardWidth={cardWidth}
              aspectRatio={preset === 'panorama' ? 0.78 : 0.82}
              speed={12}
              gap={preset === 'orbit' ? 24 : 18}
              tilt={preset === 'cylinder' ? -5 : undefined}
              autoplay={playing ? 'drift' : 'off'}
              interval={3.5}
              direction="left"
              momentum={0.62}
              snap
              pauseOnHover
              focusOnClick
              draggable
              parallax={0.28}
              stretch={0.55}
              fadeColor="#101114"
              depthFade={preset === 'panorama' ? 0.34 : 0.48}
              innerShade={0.55}
              cornerRadius={20}
              captions={false}
              onChange={(idx) => setActiveIndex(idx)}
              onItemClick={(_, idx) => {
                const chosen = curated[idx];
                if (chosen) navigate(`/eventos/${chosen.slug}`);
              }}
            />
          </div>
        ) : (
          <div className="wrap">
            <div className="w12-trending__list" role="list" aria-label="Eventos destacados en vista lista">
              {curated.map((ev, idx) => (
                <Link
                  key={ev.id}
                  to={`/eventos/${ev.slug}`}
                  className={`w12-trending__list-card ${idx === safeIndex ? 'is-active' : ''}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                >
                  <img src={ev.image.photography?.portrait ?? ev.image.photo} alt={ev.title} loading="lazy" />
                  <div>
                    <small>{genreLabel(ev.genre)} · {ev.city}</small>
                    <strong>{publicLabel(ev.title)}</strong>
                    <span>{dateLabel(ev)}</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="wrap">
        <div className="w12-trending__sync">
          <div className="w12-trending__num" aria-hidden="true">
            {String(safeIndex + 1).padStart(2, '0')}
            <span>/{String(curated.length).padStart(2, '0')}</span>
          </div>

          <div className="w12-trending__info">
            <small>
              {scope === 'local' ? `Selección editorial en ${selectedUnit}` : 'Selección editorial nacional'} · {genreLabel(active.genre)} · Preset {preset}
            </small>
            <h3>{publicLabel(active.title)}</h3>
            <p>{publicLabel(active.artist)}</p>
          </div>

          <div className="w12-trending__meta">
            <div>
              <span>Fecha DEMO</span>
              <strong>{dateLabel(active)} · {formatTime(active.startsAt)} h</strong>
            </div>
            <div>
              <span>Ciudad y recinto</span>
              <strong>{active.city} · {publicLabel(active.venue)}</strong>
            </div>
            <div>
              <span>Precio ref.</span>
              <strong>{price === 0 ? 'Ingreso libre · QR' : `Desde ${formatPrice(price)}`}</strong>
            </div>
          </div>

          <div className="w12-trending__actions">
            <Link to={`/eventos/${active.slug}`} className="btn btn--accent">
              Ver evento <Icon name="arrow-right" size={18} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
