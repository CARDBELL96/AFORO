import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from '../router';
import { DiscoverMark } from './Brand';
import { Icon } from './Icon';
import { Photo } from './Photo';
import { GENRES, type GenreId } from '../data/events';
import { useStore } from '../lib/store';
import { useSession } from '../lib/identity/session';
import { formatDateShort, formatPrice } from '../lib/format';
import { CoreError } from '../lib/commerce/core-client';
import {
  fetchDiscoverStatus,
  queryDiscover,
  type DiscoverDateWindow,
  type DiscoverHistoryTurn,
  type DiscoverRecommendation,
  type DiscoverResponse,
} from '../lib/discover/client';
import type { FloatingDiscoverState } from './FloatingDiscover';

interface Turn {
  id: number;
  query: string;
  response?: DiscoverResponse;
  error?: string;
  cancelled?: boolean;
}

const QUICK_PROMPTS = [
  {
    id: 'couple',
    label: 'Planes en pareja',
    query: 'Quiero ir a un concierto con mi enamorada con un presupuesto de S/ 150 entre los dos',
  },
  {
    id: 'weekend',
    label: 'Este fin de semana',
    query: '¿Qué conciertos y eventos hay este fin de semana?',
  },
  {
    id: 'near',
    label: 'Cerca de mí',
    query: 'Recomiéndame conciertos cerca de mi ciudad en Escena Local',
  },
  {
    id: 'free',
    label: 'Eventos gratuitos',
    query: 'Muéstrame eventos gratuitos o las opciones más económicas disponibles',
  },
  {
    id: 'compare',
    label: 'Comparar eventos',
    query: 'Compara los conciertos más destacados disponibles por precio y recinto',
  },
  {
    id: 'tastes',
    label: 'Según mis gustos',
    query: 'Recomiéndame conciertos según mis gustos musicales',
  },
] as const;

const BUDGET_OPTIONS = [
  { value: '', label: 'Cualquier presupuesto' },
  { value: 'free', label: 'Solo gratuitos' },
  { value: '80', label: 'Hasta S/ 80' },
  { value: '150', label: 'Hasta S/ 150' },
  { value: '250', label: 'Hasta S/ 250' },
  { value: '400', label: 'Hasta S/ 400' },
] as const;

export function FloatingDiscoverWidget({
  viewState,
  onChangeView,
  onTurnCountChange,
  onThinkingChange,
  isCustomPosition = false,
  onResetPosition,
}: {
  viewState: FloatingDiscoverState;
  onChangeView: (next: FloatingDiscoverState) => void;
  onTurnCountChange: (count: number) => void;
  onThinkingChange: (thinking: boolean) => void;
  isCustomPosition?: boolean;
  onResetPosition?: () => void;
}) {
  const { events, globalCity } = useStore();
  const { profile: user } = useSession();

  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState('');
  const [phase, setPhase] = useState<'idle' | 'thinking' | 'ready' | 'cancelled' | 'error'>('idle');
  const [modeLabel, setModeLabel] = useState<'generative' | 'fallback'>('generative');
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Filtros visuales integrados: ubicación, presupuesto, género y fecha
  const [cityFilter, setCityFilter] = useState('');
  const [budgetFilter, setBudgetFilter] = useState<string>('');
  const [genreFilter, setGenreFilter] = useState<string>('');
  const [dateWindow, setDateWindow] = useState<DiscoverDateWindow>('any');
  const [useSavedPrefs, setUseSavedPrefs] = useState(Boolean(user?.genres?.length || user?.city));

  const abortRef = useRef<AbortController | null>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const windowRef = useRef<HTMLElement>(null);

  const isVisible = viewState === 'open' || viewState === 'expanded';
  const isExpanded = viewState === 'expanded';

  const cities = useMemo(
    () =>
      Array.from(new Set(events.map((e) => e.city).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'es'),
      ),
    [events],
  );

  const eventById = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);
  const eventBySlug = useMemo(() => new Map(events.map((e) => [e.slug, e])), [events]);

  const activeFiltersCount =
    (cityFilter ? 1 : 0) +
    (budgetFilter ? 1 : 0) +
    (genreFilter ? 1 : 0) +
    (dateWindow !== 'any' ? 1 : 0);

  useEffect(() => {
    const controller = new AbortController();
    void fetchDiscoverStatus(controller.signal).then((st) => setModeLabel(st.mode));
    return () => controller.abort();
  }, []);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    onTurnCountChange(turns.length);
  }, [turns.length, onTurnCountChange]);

  useEffect(() => {
    onThinkingChange(phase === 'thinking');
  }, [phase, onThinkingChange]);

  // Al abrir el panel, enfocar el campo de escritura y desplazar al último mensaje
  useEffect(() => {
    if (!isVisible) return;
    requestAnimationFrame(() => {
      if (threadRef.current) {
        threadRef.current.scrollTop = threadRef.current.scrollHeight;
      }
      inputRef.current?.focus();
    });
  }, [isVisible]);

  // Desplazar el hilo al agregar mensajes o respuestas
  useEffect(() => {
    if (!isVisible || !threadRef.current) return;
    threadRef.current.scrollTop = threadRef.current.scrollHeight;
  }, [turns, phase, isVisible]);

  // Soporte de teclado virtual móvil (visualViewport) + bloqueo de scroll de fondo en móvil
  useEffect(() => {
    if (!isVisible) return;
    const isMobile = () => window.matchMedia('(max-width: 768px)').matches;

    const syncViewport = () => {
      const el = windowRef.current;
      if (!el) return;
      if (isMobile() && window.visualViewport) {
        el.style.setProperty('--fd-vvh', `${Math.round(window.visualViewport.height)}px`);
      } else {
        el.style.removeProperty('--fd-vvh');
      }
    };

    syncViewport();
    const vv = window.visualViewport;
    vv?.addEventListener('resize', syncViewport);
    vv?.addEventListener('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);

    let prevOverflow = '';
    if (isMobile()) {
      prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      try {
        window.history.pushState({ aforoDiscoverOpen: true }, '');
      } catch {
        // Ignorar en entornos restringidos
      }
    }

    const onPopState = () => {
      if (isMobile()) {
        onChangeView(turns.length > 0 ? 'minimized' : 'closed');
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onChangeView(turns.length > 0 ? 'minimized' : 'closed');
      }
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('keydown', onKeyDown);

    return () => {
      vv?.removeEventListener('resize', syncViewport);
      vv?.removeEventListener('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('keydown', onKeyDown);
      if (isMobile()) {
        document.body.style.overflow = prevOverflow;
      }
    };
  }, [isVisible, onChangeView, turns.length]);

  const executeQuery = async (rawQuery: string, forceSavedPrefs?: boolean) => {
    const trimmed = rawQuery.trim();
    if (trimmed.length < 2) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    // Incorporar género seleccionado en la consulta natural si el usuario eligió el filtro visual
    const genreLabel = genreFilter ? GENRES.find((g) => g.id === genreFilter)?.label : undefined;
    const effectiveQuery =
      genreLabel && !trimmed.toLowerCase().includes(genreLabel.toLowerCase())
        ? `${trimmed} (género: ${genreLabel})`
        : trimmed;

    const turnId = Date.now() + Math.floor(Math.random() * 1000);
    const history: DiscoverHistoryTurn[] = turns
      .slice(-4)
      .flatMap((t): DiscoverHistoryTurn[] => [
        { role: 'user', text: t.query.slice(0, 280) },
        ...(t.response ? [{ role: 'assistant' as const, text: t.response.reply.slice(0, 280) }] : []),
      ])
      .slice(-8);

    setDraft('');
    setTurns((prev) => [...prev.slice(-7), { id: turnId, query: trimmed }]);
    setPhase('thinking');

    const applySaved = forceSavedPrefs ?? useSavedPrefs;
    const explicitGenres = genreFilter ? [genreFilter as GenreId] : undefined;
    const savedGenres = (user?.genres?.slice(0, 6) as GenreId[] | undefined) || undefined;

    const preferences =
      explicitGenres || (applySaved && user)
        ? {
            city: cityFilter || (applySaved ? user?.city || undefined : undefined),
            genres: explicitGenres ?? (applySaved ? savedGenres : undefined),
            useSavedPreferences: Boolean(applySaved && user),
          }
        : undefined;

    const maxTotalBudgetPen =
      budgetFilter && budgetFilter !== 'free' ? Number(budgetFilter) : undefined;
    const freeOnly = budgetFilter === 'free' ? true : undefined;

    try {
      const response = await queryDiscover(
        {
          version: 1,
          query: effectiveQuery,
          history: history.length ? history : undefined,
          preferences,
          filters: {
            city: cityFilter || undefined,
            dateWindow: dateWindow !== 'any' ? dateWindow : undefined,
            maxTotalBudgetPen: Number.isFinite(maxTotalBudgetPen) ? maxTotalBudgetPen : undefined,
            freeOnly,
          },
        },
        events,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setModeLabel(response.mode);
      setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, response } : t)));
      setPhase('ready');
    } catch (error) {
      if (controller.signal.aborted) {
        setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, cancelled: true } : t)));
        setPhase('cancelled');
        return;
      }
      const message =
        error instanceof CoreError
          ? error.message
          : 'No pudimos completar tu consulta ahora mismo. Puedes intentar nuevamente o explorar la cartelera.';
      setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, error: message } : t)));
      setPhase('error');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void executeQuery(draft);
  };

  const handleChip = (chip: (typeof QUICK_PROMPTS)[number]) => {
    if (chip.id === 'near') {
      const targetCity =
        cityFilter || (globalCity && globalCity.toUpperCase() !== 'TODAS' ? globalCity : user?.city || '');
      const text = targetCity
        ? `Recomiéndame conciertos en ${targetCity} y opciones en Escena Local`
        : chip.query;
      void executeQuery(text, true);
      return;
    }
    if (chip.id === 'tastes') {
      void executeQuery(chip.query, true);
      return;
    }
    void executeQuery(chip.query, false);
  };

  const resetConversation = () => {
    abortRef.current?.abort();
    setTurns([]);
    setDraft('');
    setPhase('idle');
    inputRef.current?.focus();
  };

  const handleEventNavigate = () => {
    // En móviles o al abrir ficha, minimizar para despejar la pantalla conservando el hilo
    if (window.matchMedia('(max-width: 768px)').matches) {
      onChangeView('minimized');
    }
  };

  const resolveEvent = (rec: DiscoverRecommendation) => eventById.get(rec.id) ?? eventBySlug.get(rec.slug);

  if (!isVisible) return null;

  return (
    <aside
      ref={windowRef}
      className={`fd-window ${isExpanded ? 'fd-window--expanded' : ''}`}
      role="dialog"
      aria-label="AFORO Discover, asistente conversacional de eventos"
      aria-modal="false"
      data-discover-state={phase}
    >
      {/* Encabezado fijo */}
      <header className="fd-head">
        <div className="fd-head__brand">
          <span className="fd-head__orb" aria-hidden="true">
            <DiscoverMark size={18} loading={phase === 'thinking'} />
          </span>
          <div className="fd-head__titles">
            <strong>aforo discover</strong>
            <span role="status" aria-live="polite">
              {phase === 'thinking'
                ? 'Consultando catálogo real…'
                : modeLabel === 'generative'
                  ? 'Gemini · Catálogo verificado'
                  : 'Búsqueda determinista'}
            </span>
          </div>
        </div>

        <div className="fd-head__actions">
          {isCustomPosition && onResetPosition && (
            <button
              type="button"
              className="fd-icon-btn"
              onClick={onResetPosition}
              aria-label="Restablecer posición del botón Discover"
              title="Restablecer posición del botón"
            >
              <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M3.2 8a4.8 4.8 0 1 0 1.4-3.4L3 6.2M3 3.2v3h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          )}
          {turns.length > 0 && (
            <button
              type="button"
              className="fd-icon-btn"
              onClick={resetConversation}
              aria-label="Nueva conversación"
              title="Nueva conversación"
            >
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                <path d="M8 3.2V12.8M3.2 8H12.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          )}
          <button
            type="button"
            className="fd-icon-btn fd-icon-btn--desktop-only"
            onClick={() => onChangeView(isExpanded ? 'open' : 'expanded')}
            aria-label={isExpanded ? 'Contraer ventana' : 'Expandir ventana'}
            title={isExpanded ? 'Contraer ventana' : 'Expandir ventana'}
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              {isExpanded ? (
                <path d="M6 2V6H2M10 14V10H14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <path d="M10 2H14V6M6 14H2V10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              )}
            </svg>
          </button>
          <button
            type="button"
            className="fd-icon-btn"
            onClick={() => onChangeView('minimized')}
            aria-label="Minimizar asistente"
            title="Minimizar"
          >
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3.5 8H12.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
          <button
            type="button"
            className="fd-icon-btn"
            onClick={() => onChangeView('closed')}
            aria-label="Cerrar AFORO Discover"
            title="Cerrar"
          >
            <Icon name="close" size={16} />
          </button>
        </div>
      </header>

      {/* Barra de filtros visuales integrados */}
      <div className="fd-filter-bar">
        <button
          type="button"
          className={`fd-filter-toggle ${filtersOpen || activeFiltersCount > 0 ? 'is-active' : ''}`}
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((prev) => !prev)}
        >
          <span>Filtros{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}</span>
          <span aria-hidden="true">{filtersOpen ? '▴' : '▾'}</span>
        </button>

        {user && (user.city || user.genres?.length) && (
          <label className="fd-pref-pill">
            <input
              type="checkbox"
              checked={useSavedPrefs}
              onChange={(e) => setUseSavedPrefs(e.target.checked)}
            />
            <span>Mis gustos</span>
          </label>
        )}

        {activeFiltersCount > 0 && (
          <button
            type="button"
            className="fd-clear-filters"
            onClick={() => {
              setCityFilter('');
              setBudgetFilter('');
              setGenreFilter('');
              setDateWindow('any');
            }}
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {filtersOpen && (
        <div className="fd-filters-grid" role="region" aria-label="Filtros visuales de descubrimiento">
          <label className="fd-field">
            <span>Ubicación</span>
            <select aria-label="Filtrar por ubicación" value={cityFilter} onChange={(e) => setCityFilter(e.target.value)}>
              <option value="">Todo el Perú</option>
              {cities.slice(0, 40).map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </label>

          <label className="fd-field">
            <span>Presupuesto</span>
            <select aria-label="Filtrar por presupuesto" value={budgetFilter} onChange={(e) => setBudgetFilter(e.target.value)}>
              {BUDGET_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <label className="fd-field">
            <span>Género</span>
            <select aria-label="Filtrar por género" value={genreFilter} onChange={(e) => setGenreFilter(e.target.value)}>
              <option value="">Todos los géneros</option>
              {GENRES.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.label}
                </option>
              ))}
            </select>
          </label>

          <label className="fd-field">
            <span>Fecha</span>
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
      )}

      {/* Hilo conversacional scrollable único */}
      <div ref={threadRef} className="fd-thread">
        {turns.length === 0 ? (
          <div className="fd-empty">
            <p className="fd-empty__eyebrow">ASISTENTE DE DESCUBRIMIENTO</p>
            <h3>¿Qué te provoca vivir hoy?</h3>
            <p className="fd-empty__copy">
              Dime género, ciudad, fecha o presupuesto. Buscamos únicamente en el catálogo real publicado de AFORO.
            </p>
            <div className="fd-chips" aria-label="Sugerencias rápidas">
              {QUICK_PROMPTS.map((chip) => (
                <button key={chip.id} type="button" className="fd-chip" onClick={() => handleChip(chip)}>
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          turns.map((turn) => (
            <article key={turn.id} className="fd-turn">
              <div className="fd-msg fd-msg--user">
                <p>{turn.query}</p>
              </div>

              {!turn.response && !turn.error && !turn.cancelled && (
                <div className="fd-msg fd-msg--thinking" aria-busy="true">
                  <DiscoverMark size={16} loading />
                  <span>Consultando eventos, recintos y disponibilidad real…</span>
                  <button
                    type="button"
                    className="fd-inline-btn"
                    onClick={() => {
                      abortRef.current?.abort();
                      setPhase('cancelled');
                    }}
                  >
                    Cancelar
                  </button>
                </div>
              )}

              {turn.cancelled && (
                <div className="fd-msg fd-msg--notice">
                  <p>Consulta cancelada. Puedes reformular tu búsqueda cuando quieras.</p>
                </div>
              )}

              {turn.error && (
                <div className="fd-msg fd-msg--error" role="alert">
                  <p>{turn.error}</p>
                  <div className="fd-recovery">
                    <button type="button" className="fd-inline-btn" onClick={() => void executeQuery(turn.query)}>
                      Reintentar
                    </button>
                    <Link
                      to={`/eventos?q=${encodeURIComponent(turn.query.slice(0, 60))}`}
                      className="fd-inline-btn fd-inline-btn--accent"
                      onClick={handleEventNavigate}
                    >
                      Ir a cartelera
                    </Link>
                  </div>
                </div>
              )}

              {turn.response && (
                <div className="fd-msg fd-msg--assistant">
                  <p className="fd-reply">{turn.response.reply}</p>
                  {turn.response.providerNotice && (
                    <p className="fd-notice">{turn.response.providerNotice}</p>
                  )}

                  {/* Comparativa de eventos dentro del chat */}
                  {turn.response.comparison && turn.response.comparison.length >= 2 && (
                    <div className="fd-compare" aria-label="Comparativa de eventos reales">
                      <span className="fd-compare__title">Comparativa del catálogo</span>
                      <div className="fd-compare__list">
                        {turn.response.comparison.map((row) => (
                          <Link
                            key={row.slug}
                            to={`/eventos/${row.slug}`}
                            className="fd-compare__row"
                            onClick={handleEventNavigate}
                          >
                            <div>
                              <strong>{row.title}</strong>
                              <small>
                                {row.city} · {row.startsOn}
                              </small>
                            </div>
                            <span className="fd-compare__price">
                              {row.minPricePen === 0 ? 'Gratis' : formatPrice(row.minPricePen)}
                            </span>
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Tarjetas de eventos reales */}
                  {turn.response.recommendations.length > 0 && (
                    <div className="fd-cards">
                      {turn.response.recommendations.slice(0, isExpanded ? 6 : 4).map((rec) => {
                        const ev = resolveEvent(rec);
                        return (
                          <Link
                            key={rec.id}
                            to={rec.href || `/eventos/${rec.slug}`}
                            className="fd-card"
                            onClick={handleEventNavigate}
                          >
                            <div className="fd-card__media">
                              {ev?.image ? (
                                <Photo image={ev.image} mode="poster" />
                              ) : (
                                <span className="fd-card__placeholder">aforo</span>
                              )}
                            </div>
                            <div className="fd-card__body">
                              <div className="fd-card__top">
                                <span className="fd-card__cat">{rec.category}</span>
                                <span className="fd-card__price">
                                  {rec.isFree ? 'Gratis' : `Desde ${formatPrice(rec.minPricePen)}`}
                                </span>
                              </div>
                              <h4>{rec.title}</h4>
                              <p>
                                {formatDateShort(rec.startsOn)} · {rec.city}
                              </p>
                              <small>{rec.venue}</small>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  )}

                  {turn.response.localSceneLink && (
                    <Link
                      to={turn.response.localSceneLink.href}
                      className="fd-local-link"
                      onClick={handleEventNavigate}
                    >
                      {turn.response.localSceneLink.label} →
                    </Link>
                  )}

                  {turn.response.followUps.length > 0 && (
                    <div className="fd-followups">
                      {turn.response.followUps.slice(0, 3).map((fu) => (
                        <button
                          key={fu}
                          type="button"
                          className="fd-chip fd-chip--sm"
                          onClick={() => void executeQuery(fu)}
                        >
                          {fu}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </article>
          ))
        )}
      </div>

      {/* Compositor inferior siempre accesible (soporta teclado virtual móvil) */}
      <form className="fd-composer" onSubmit={handleSubmit} role="search" aria-label="Enviar consulta a AFORO Discover">
        <label htmlFor="fd-input" className="sr-only">
          Escribe qué evento o plan buscas
        </label>
        <textarea
          ref={inputRef}
          id="fd-input"
          className="fd-composer__input"
          rows={1}
          maxLength={400}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void executeQuery(draft);
            }
          }}
          placeholder="Ej. Rock indie en Lima este fin de semana…"
        />
        <button
          type="submit"
          className="fd-composer__send"
          aria-label="Enviar consulta"
          disabled={draft.trim().length < 2 || phase === 'thinking'}
        >
          <Icon name="arrow-up" size={17} />
        </button>
      </form>
    </aside>
  );
}
