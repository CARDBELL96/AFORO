import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { DiscoverMark } from './Brand';
import { useSession } from '../lib/identity/session';

export type FloatingDiscoverState = 'closed' | 'minimized' | 'open' | 'expanded';

// Carga estrictamente bajo demanda: el motor conversacional, filtros y tarjetas NO entran al bundle inicial
const LazyFloatingDiscoverWidget = lazy(() =>
  import('./FloatingDiscoverWidget').then((mod) => ({ default: mod.FloatingDiscoverWidget })),
);

export function FloatingDiscover({ suppressed = false }: { suppressed?: boolean }) {
  const { profile } = useSession();
  const [viewState, setViewState] = useState<FloatingDiscoverState>('closed');
  const [hasLoadedWidget, setHasLoadedWidget] = useState(false);
  const [turnCount, setTurnCount] = useState(0);
  const [isThinking, setIsThinking] = useState(false);
  const [welcomeVisible, setWelcomeVisible] = useState(false);
  const [sessionResetKey, setSessionResetKey] = useState(0);
  const launcherRef = useRef<HTMLButtonElement>(null);

  // Aislamiento de conversaciones por cuenta: al cerrar sesión o cambiar de usuario, limpiar todo contexto en memoria
  const ownerKey = profile?.id ?? 'guest';
  const prevOwnerRef = useRef(ownerKey);
  useEffect(() => {
    if (prevOwnerRef.current !== ownerKey) {
      prevOwnerRef.current = ownerKey;
      setViewState('closed');
      setTurnCount(0);
      setIsThinking(false);
      setSessionResetKey((k) => k + 1);
    }
  }, [ownerKey]);

  // Mensaje de bienvenida discreto y temporal (nunca abre automáticamente el chat)
  useEffect(() => {
    if (suppressed || viewState !== 'closed' || hasLoadedWidget) {
      setWelcomeVisible(false);
      return;
    }
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const showTimer = window.setTimeout(() => setWelcomeVisible(true), reduced ? 400 : 1800);
    const hideTimer = window.setTimeout(() => setWelcomeVisible(false), 8800);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [suppressed, viewState, hasLoadedWidget]);

  // Si se abre Wallet, Cart, Checkout u otro modal, minimizar automáticamente sin perder el hilo
  useEffect(() => {
    if (suppressed && (viewState === 'open' || viewState === 'expanded')) {
      setViewState(turnCount > 0 ? 'minimized' : 'closed');
    }
  }, [suppressed, viewState, turnCount]);

  // Permitir abrir desde el botón "Discover" del header en cualquier ruta
  useEffect(() => {
    const onOpen = () => {
      if (suppressed) return;
      setWelcomeVisible(false);
      setHasLoadedWidget(true);
      setViewState('open');
    };
    window.addEventListener('aforo:open-discover', onOpen);
    return () => window.removeEventListener('aforo:open-discover', onOpen);
  }, [suppressed]);

  const openAssistant = () => {
    setWelcomeVisible(false);
    setHasLoadedWidget(true);
    setViewState('open');
  };

  const handleStateChange = (next: FloatingDiscoverState) => {
    setViewState(next);
    if (next === 'closed' || next === 'minimized') {
      requestAnimationFrame(() => launcherRef.current?.focus());
    }
  };

  const isExpandedOrOpen = viewState === 'open' || viewState === 'expanded';

  return (
    <div
      className="fd-root"
      data-fd-state={viewState}
      data-fd-suppressed={suppressed ? 'true' : 'false'}
    >
      {/* Launcher fijo en esquina inferior derecha (visible en closed / minimized cuando no hay modal activo) */}
      {!suppressed && !isExpandedOrOpen && (
        <div className="fd-launcher-wrap">
          {welcomeVisible && viewState === 'closed' && (
            <div className="fd-welcome-toast" role="status" aria-live="polite">
              <span>¿Buscas conciertos por ciudad, fecha o presupuesto?</span>
              <button
                type="button"
                className="fd-welcome-toast__close"
                aria-label="Ocultar aviso de bienvenida"
                onClick={() => setWelcomeVisible(false)}
              >
                ×
              </button>
            </div>
          )}

          <button
            ref={launcherRef}
            type="button"
            className={`fd-launcher ${viewState === 'minimized' ? 'fd-launcher--minimized' : ''}`}
            onClick={openAssistant}
            aria-haspopup="dialog"
            aria-expanded={false}
            aria-label={
              viewState === 'minimized'
                ? `Reabrir AFORO Discover (${turnCount} ${turnCount === 1 ? 'consulta' : 'consultas'})`
                : 'Abrir AFORO Discover, asistente inteligente de eventos'
            }
          >
            <span className="fd-launcher__orb" aria-hidden="true">
              <DiscoverMark size={22} loading={isThinking} />
            </span>
            <span className="fd-launcher__copy">
              <strong>Discover</strong>
              <small>
                {viewState === 'minimized'
                  ? isThinking
                    ? 'Generando plan…'
                    : `${turnCount} ${turnCount === 1 ? 'mensaje activo' : 'mensajes activos'}`
                  : '¿Buscamos un plan?'}
              </small>
            </span>
            <span className="fd-launcher__chevron" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
                <path d="M4 10L8 6L12 10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
          </button>
        </div>
      )}

      {/* Panel conversacional cargado estrictamente bajo demanda y preservado entre páginas */}
      {hasLoadedWidget && (
        <Suspense
          fallback={
            isExpandedOrOpen ? (
              <aside className="fd-window fd-window--loading" role="status" aria-live="polite" aria-label="Cargando AFORO Discover">
                <DiscoverMark size={24} loading />
                <span>Cargando AFORO Discover…</span>
              </aside>
            ) : null
          }
        >
          <LazyFloatingDiscoverWidget
            key={sessionResetKey}
            viewState={viewState}
            onChangeView={handleStateChange}
            onTurnCountChange={setTurnCount}
            onThinkingChange={setIsThinking}
          />
        </Suspense>
      )}
    </div>
  );
}
