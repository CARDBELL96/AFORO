import { lazy, Suspense, useMemo, useState, type FormEvent } from 'react';
import { DiscoverMark } from './Brand';
import { Icon } from './Icon';
import { useStore } from '../lib/store';
import { useSession } from '../lib/identity/session';
import type { DiscoverDateWindow } from '../lib/discover/client';

// Carga estrictamente diferida: el motor conversacional completo no entra al bundle inicial
const LazyDiscoverPanel = lazy(() =>
  import('./DiscoverPanel').then((mod) => ({ default: mod.DiscoverPanel })),
);

const QUICK_PROMPTS = [
  {
    id: 'couple',
    label: 'Planes en pareja',
    query: 'Quiero ir a un concierto con mi enamorada con un presupuesto de S/ 150 entre los dos',
  },
  {
    id: 'near',
    label: 'Cerca de mí',
    query: 'Recomiéndame conciertos cerca de mi ciudad en Escena Local',
  },
  {
    id: 'weekend',
    label: 'Este fin de semana',
    query: '¿Qué conciertos y eventos hay este fin de semana?',
  },
  {
    id: 'free',
    label: 'Eventos gratuitos',
    query: 'Muéstrame eventos gratuitos o las opciones más económicas disponibles',
  },
  {
    id: 'tastes',
    label: 'Según mis gustos',
    query: 'Recomiéndame conciertos según mis gustos musicales',
  },
  {
    id: 'compare',
    label: 'Comparar eventos',
    query: 'Compara los conciertos más destacados disponibles por precio y recinto',
  },
] as const;

export function DiscoverBar({
  compact = false,
  id = 'discover',
}: {
  compact?: boolean;
  id?: string;
}) {
  const { globalCity, events } = useStore();
  const { profile: user } = useSession();
  const [draft, setDraft] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [dateWindow, setDateWindow] = useState<DiscoverDateWindow>('any');
  const [panelOpen, setPanelOpen] = useState(false);
  const [seedQuery, setSeedQuery] = useState<{ text: string; seq: number; useSaved?: boolean } | null>(null);

  const cities = useMemo(
    () =>
      Array.from(new Set(events.map((e) => e.city).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'es'),
      ),
    [events],
  );

  const launch = (text: string, useSaved = false) => {
    const trimmed = text.trim();
    if (trimmed.length < 2) return;
    setDraft(trimmed);
    setPanelOpen(true);
    setSeedQuery((prev) => ({ text: trimmed, seq: (prev?.seq ?? 0) + 1, useSaved }));
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    launch(draft, Boolean(user?.genres?.length));
  };

  const handleChip = (chip: (typeof QUICK_PROMPTS)[number]) => {
    if (chip.id === 'near') {
      const targetCity = cityFilter || (globalCity && globalCity.toUpperCase() !== 'TODAS' ? globalCity : user?.city || '');
      const text = targetCity
        ? `Recomiéndame conciertos en ${targetCity} y opciones en Escena Local`
        : chip.query;
      launch(text, true);
      return;
    }
    if (chip.id === 'tastes') {
      launch(chip.query, true);
      return;
    }
    launch(chip.query, false);
  };

  return (
    <section
      id={id}
      className={`discover-shell ${compact ? 'discover-shell--compact' : ''}`}
      aria-labelledby={`${id}-heading`}
    >
      <div className="wrap">
        <div className="discover-card">
          <div className="discover-card__top">
            <span className="discover-brand-pill">
              <DiscoverMark size={20} />
              <span className="discover-brand-pill__name">aforo discover</span>
              <span className="discover-brand-pill__tag">IA · Compradores</span>
            </span>
            <button
              type="button"
              className="discover-expand-btn"
              onClick={() => setPanelOpen((prev) => !prev)}
              aria-expanded={panelOpen}
              aria-controls={`${id}-panel`}
            >
              {panelOpen ? 'Contraer asistente' : 'Expandir asistente'}
            </button>
          </div>

          <p className="discover-eyebrow">TU PRÓXIMA EXPERIENCIA EMPIEZA AQUÍ</p>
          <h2 id={`${id}-heading`} className="discover-heading">
            ¿Qué te provoca hacer?
          </h2>
          <p className="discover-sub">
            Cuéntame qué música te gusta, dónde estás o cuánto quieres gastar. Consultamos el catálogo real de aforo sin inventar eventos.
          </p>

          <form className="discover-composer" onSubmit={handleSubmit} role="search" aria-label="Búsqueda inteligente AFORO Discover">
            <label htmlFor={`${id}-input`} className="sr-only">
              Describe el evento o plan que buscas
            </label>
            <textarea
              id={`${id}-input`}
              className="discover-composer__input"
              rows={compact ? 2 : 2}
              maxLength={400}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  launch(draft, Boolean(user?.genres?.length));
                }
              }}
              placeholder="Ej. Quiero ir a un concierto con mi enamorada, en Ayacucho, con un presupuesto de S/ 150 entre los dos."
            />

            <div className="discover-composer__bar">
              <div className="discover-composer__controls">
                <label className="discover-mini-select">
                  <Icon name="pin" size={15} />
                  <span className="sr-only">Ciudad opcional</span>
                  <select
                    aria-label="Filtrar por ciudad"
                    value={cityFilter}
                    onChange={(e) => setCityFilter(e.target.value)}
                  >
                    <option value="">Todo el Perú</option>
                    {cities.slice(0, 40).map((city) => (
                      <option key={city} value={city}>
                        {city}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="discover-mini-select">
                  <Icon name="calendar" size={15} />
                  <span className="sr-only">Ventana de fecha</span>
                  <select
                    aria-label="Filtrar por fecha"
                    value={dateWindow}
                    onChange={(e) => setDateWindow(e.target.value as DiscoverDateWindow)}
                  >
                    <option value="any">Cualquier fecha</option>
                    <option value="weekend">Este fin de semana</option>
                    <option value="week">Esta semana</option>
                    <option value="month">Este mes</option>
                  </select>
                </label>
              </div>

              <button
                type="submit"
                className="discover-submit"
                aria-label="Enviar consulta a AFORO Discover"
                disabled={draft.trim().length < 2}
              >
                <Icon name="arrow-up" size={18} />
              </button>
            </div>
          </form>

          <ul className="discover-chips" aria-label="Sugerencias rápidas de descubrimiento">
            {QUICK_PROMPTS.map((chip) => (
              <li key={chip.id}>
                <button type="button" className="discover-chip" onClick={() => handleChip(chip)}>
                  {chip.label}
                </button>
              </li>
            ))}
          </ul>

          <div className="discover-foot">
            <span className="discover-foot__hint">
              <Icon name="search" size={15} />
              Explora el catálogo real mediante lenguaje natural.
            </span>
          </div>

          {panelOpen && (
            <div id={`${id}-panel`} className="discover-panel-mount">
              <Suspense
                fallback={
                  <div className="discover-loading-inline" role="status" aria-live="polite">
                    <DiscoverMark size={20} loading />
                    <span>Cargando AFORO Discover…</span>
                  </div>
                }
              >
                <LazyDiscoverPanel
                  seedQuery={seedQuery}
                  cityFilter={cityFilter}
                  dateWindow={dateWindow}
                  onSelectFollowUp={(text) => launch(text, Boolean(user?.genres?.length))}
                  onClose={() => setPanelOpen(false)}
                />
              </Suspense>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
