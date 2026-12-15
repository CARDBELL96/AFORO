import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from '../router';
import { DiscoverMark } from './Brand';
import { Icon } from './Icon';
import { Photo } from './Photo';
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
import type { GenreId } from '../data/events';

interface Turn {
  id: number;
  query: string;
  response?: DiscoverResponse;
  error?: string;
  cancelled?: boolean;
}

export function DiscoverPanel({
  seedQuery,
  cityFilter,
  dateWindow,
  onSelectFollowUp,
  onClose,
}: {
  seedQuery: { text: string; seq: number; useSaved?: boolean } | null;
  cityFilter: string;
  dateWindow: DiscoverDateWindow;
  onSelectFollowUp: (text: string) => void;
  onClose: () => void;
}) {
  const { events } = useStore();
  const { profile: user } = useSession();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [phase, setPhase] = useState<'idle' | 'thinking' | 'ready' | 'cancelled' | 'error'>('idle');
  const [modeLabel, setModeLabel] = useState<'generative' | 'fallback'>('generative');
  const [useSavedPrefs, setUseSavedPrefs] = useState(Boolean(user?.genres?.length || user?.city));
  const abortRef = useRef<AbortController | null>(null);
  const lastSeqRef = useRef<number>(0);

  const eventById = useMemo(() => new Map(events.map((e) => [e.id, e])), [events]);
  const eventBySlug = useMemo(() => new Map(events.map((e) => [e.slug, e])), [events]);

  useEffect(() => {
    const controller = new AbortController();
    void fetchDiscoverStatus(controller.signal).then((st) => setModeLabel(st.mode));
    return () => controller.abort();
  }, []);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const executeQuery = async (queryText: string, forceSavedPrefs?: boolean) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    const turnId = Date.now() + Math.floor(Math.random() * 1000);
    const history: DiscoverHistoryTurn[] = turns
      .slice(-3)
      .flatMap((t): DiscoverHistoryTurn[] => [
        { role: 'user', text: t.query.slice(0, 280) },
        ...(t.response ? [{ role: 'assistant' as const, text: t.response.reply.slice(0, 280) }] : []),
      ])
      .slice(-6);

    setTurns((prev) => [...prev.slice(-4), { id: turnId, query: queryText }]);
    setPhase('thinking');

    const applySaved = forceSavedPrefs ?? useSavedPrefs;
    const preferences =
      applySaved && user
        ? {
            city: user.city || undefined,
            genres: (user.genres?.slice(0, 6) as GenreId[] | undefined) || undefined,
            useSavedPreferences: true,
          }
        : undefined;

    try {
      const response = await queryDiscover(
        {
          version: 1,
          query: queryText,
          history: history.length ? history : undefined,
          preferences,
          filters: {
            city: cityFilter || undefined,
            dateWindow: dateWindow !== 'any' ? dateWindow : undefined,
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
          : 'No pudimos completar tu consulta ahora mismo. Puedes intentar nuevamente o usar la búsqueda de cartelera.';
      setTurns((prev) => prev.map((t) => (t.id === turnId ? { ...t, error: message } : t)));
      setPhase('error');
    }
  };

  useEffect(() => {
    if (!seedQuery || seedQuery.seq === lastSeqRef.current) return;
    lastSeqRef.current = seedQuery.seq;
    void executeQuery(seedQuery.text, seedQuery.useSaved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seedQuery]);

  const cancelCurrent = () => {
    abortRef.current?.abort();
    setPhase('cancelled');
  };

  const resolveEvent = (rec: DiscoverRecommendation) => eventById.get(rec.id) ?? eventBySlug.get(rec.slug);

  return (
    <div className="discover-panel" data-discover-state={phase}>
      <div className="discover-panel__head">
        <div className="discover-panel__status" role="status" aria-live="polite">
          <DiscoverMark size={18} loading={phase === 'thinking'} />
          <span>
            {phase === 'thinking'
              ? 'Analizando tu intención sobre el catálogo real…'
              : modeLabel === 'generative'
                ? 'aforo discover activo · Gemini + catálogo verificado'
                : 'aforo discover · búsqueda determinista sobre catálogo'}
          </span>
        </div>

        <div className="discover-panel__tools">
          {user && (user.city || user.genres?.length) && (
            <label className="discover-pref-toggle">
              <input
                type="checkbox"
                checked={useSavedPrefs}
                onChange={(e) => setUseSavedPrefs(e.target.checked)}
              />
              <span>Usar mis gustos ({user.city || 'Perú'})</span>
            </label>
          )}
          {phase === 'thinking' && (
            <button type="button" className="btn btn--ghost discover-mini-btn" onClick={cancelCurrent}>
              Cancelar
            </button>
          )}
          {turns.length > 0 && phase !== 'thinking' && (
            <button
              type="button"
              className="btn btn--ghost discover-mini-btn"
              onClick={() => {
                setTurns([]);
                setPhase('idle');
              }}
            >
              Limpiar historial
            </button>
          )}
          <button type="button" className="btn btn--ghost discover-mini-btn" onClick={onClose} aria-label="Cerrar panel de AFORO Discover">
            <Icon name="close" size={16} />
          </button>
        </div>
      </div>

      {turns.length === 0 && phase === 'idle' && (
        <p className="discover-panel__empty">
          Escribe un plan arriba o toca una sugerencia rápida para recibir recomendaciones fundamentadas exclusivamente en los eventos publicados de AFORO.
        </p>
      )}

      <div className="discover-thread">
        {turns.map((turn) => (
          <article key={turn.id} className="discover-turn">
            <div className="discover-bubble discover-bubble--user">
              <span className="discover-bubble__role">Tú</span>
              <p>{turn.query}</p>
            </div>

            {!turn.response && !turn.error && !turn.cancelled && (
              <div className="discover-bubble discover-bubble--thinking" aria-busy="true">
                <DiscoverMark size={18} loading />
                <span>Consultando disponibilidad, precios y recintos reales…</span>
              </div>
            )}

            {turn.cancelled && (
              <div className="discover-bubble discover-bubble--notice">
                <p>Consulta cancelada. Puedes reformular tu búsqueda o abrir la cartelera completa.</p>
              </div>
            )}

            {turn.error && (
              <div className="discover-bubble discover-bubble--error" role="alert">
                <p>{turn.error}</p>
                <div className="discover-recovery">
                  <button
                    type="button"
                    className="btn btn--ghost discover-mini-btn"
                    onClick={() => void executeQuery(turn.query)}
                  >
                    Reintentar
                  </button>
                  <Link to={`/eventos?q=${encodeURIComponent(turn.query.slice(0, 60))}`} className="btn btn--accent discover-mini-btn">
                    Buscar en cartelera clásica
                  </Link>
                </div>
              </div>
            )}

            {turn.response && (
              <div className="discover-bubble discover-bubble--assistant">
                <div className="discover-assistant-lead">
                  <p>{turn.response.reply}</p>
                  {turn.response.providerNotice && (
                    <p className="discover-provider-notice">{turn.response.providerNotice}</p>
                  )}
                </div>

                {turn.response.comparison && turn.response.comparison.length >= 2 && (
                  <div className="discover-compare-wrap">
                    <table className="discover-compare-table">
                      <caption>Comparativa real del catálogo</caption>
                      <thead>
                        <tr>
                          <th>Evento</th>
                          <th>Ciudad</th>
                          <th>Fecha</th>
                          <th>Desde</th>
                          <th>Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {turn.response.comparison.map((row) => (
                          <tr key={row.slug}>
                            <td>
                              <Link to={`/eventos/${row.slug}`}>{row.title}</Link>
                            </td>
                            <td>{row.city}</td>
                            <td>{row.startsOn}</td>
                            <td>{row.minPricePen === 0 ? 'Gratis' : formatPrice(row.minPricePen)}</td>
                            <td>{row.soldOut ? 'Agotado' : `${row.availableTickets} disp.`}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {turn.response.recommendations.length > 0 ? (
                  <div className="discover-results-grid">
                    {turn.response.recommendations.map((rec) => {
                      const matched = resolveEvent(rec);
                      return (
                        <article key={rec.id} className="discover-result-card">
                          <Link to={rec.href} className="discover-result-card__media">
                            {matched ? (
                              <Photo image={matched.image} alt={matched.title} />
                            ) : (
                              <div className="discover-result-card__placeholder" aria-hidden="true">
                                <DiscoverMark size={28} />
                              </div>
                            )}
                            <span className="discover-result-card__badge">
                              {rec.isFree ? 'Gratuito' : `Desde ${formatPrice(rec.minPricePen)}`}
                            </span>
                          </Link>

                          <div className="discover-result-card__body">
                            <p className="discover-result-card__meta">
                              {rec.city} · {rec.startsOn ? formatDateShort(`${rec.startsOn}T${rec.time || '20:00'}:00-05:00`) : 'Próximamente'}
                            </p>
                            <h3 className="discover-result-card__title">
                              <Link to={rec.href}>{rec.title}</Link>
                            </h3>
                            <p className="discover-result-card__venue">{rec.venue}</p>

                            {rec.partySize > 1 && (
                              <p className="discover-result-card__plan">
                                Est. {formatPrice(rec.estimatedTotalPen)} para {rec.partySize} personas
                              </p>
                            )}

                            <ul className="discover-result-card__reasons">
                              {rec.matchReasons.map((reason) => (
                                <li key={reason}>{reason}</li>
                              ))}
                            </ul>

                            <div className="discover-result-card__actions">
                              <Link to={rec.href} className="btn btn--accent discover-mini-btn">
                                Ver ficha <Icon name="arrow-right" size={14} />
                              </Link>
                              {rec.localSceneHref && (
                                <Link to={rec.localSceneHref} className="discover-link-subtle">
                                  Escena Local
                                </Link>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                ) : (
                  <p className="discover-provider-notice">
                    No encontramos eventos que coincidan con esos criterios. Prueba ampliando la ciudad o el presupuesto.
                  </p>
                )}

                <div className="discover-assistant-foot">
                  {turn.response.localSceneLink && (
                    <Link to={turn.response.localSceneLink.href} className="btn btn--ghost discover-mini-btn">
                      <Icon name="pin" size={14} />
                      {turn.response.localSceneLink.label}
                    </Link>
                  )}
                  <Link to="/eventos" className="discover-link-subtle">
                    Ver toda la cartelera ({turn.response.totalPublishedChecked})
                  </Link>
                </div>

                {turn.response.followUps.length > 0 && (
                  <div className="discover-followups" aria-label="Consultas sugeridas">
                    {turn.response.followUps.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        className="discover-chip discover-chip--sm"
                        onClick={() => onSelectFollowUp(prompt)}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                )}

                <p className="discover-catalog-note">{turn.response.catalogNote}</p>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
