import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import { DiscoverMark } from './Brand';
import { useSession } from '../lib/identity/session';
import { useRoute } from '../router';
import {
  clearLauncherPreference,
  computeLauncherPlacement,
  DEFAULT_LAUNCHER_PREFERENCE,
  DRAG_THRESHOLD_PX,
  isDefaultPreference,
  loadLauncherPreference,
  saveLauncherPreference,
  snapToNearestEdge,
  type LauncherPlacement,
  type LauncherPreference,
  type RectLike,
  type ViewportMetrics,
} from '../lib/discover/launcher-position';

export type FloatingDiscoverState = 'closed' | 'minimized' | 'open' | 'expanded';

// Carga estrictamente bajo demanda: el motor conversacional, filtros y tarjetas NO entran al bundle inicial
const LazyFloatingDiscoverWidget = lazy(() =>
  import('./FloatingDiscoverWidget').then((mod) => ({ default: mod.FloatingDiscoverWidget })),
);

const BOTTOM_BAR_SELECTORS = '.mobilebar, [data-aforo-bottom-bar]';
const BLOCKING_OVERLAY_SELECTORS = [
  '.ticket-panel.is-open',
  '.sheet.is-open',
  '.sheet[data-open="true"]',
  '.drawer.is-open',
  '.drawer[data-open="true"]',
  '.overlay.is-open',
  '.overlay[data-open="true"]',
  'dialog[open]',
  '[role="dialog"][aria-modal="true"]',
  '.chrome.is-menu-open',
].join(', ');

function isElementVisible(el: Element): boolean {
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function toRectLike(r: DOMRect): RectLike {
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height };
}

function readPxVar(el: HTMLElement | null, prop: string): number {
  if (!el) return 0;
  const raw = window.getComputedStyle(el).getPropertyValue(prop).trim();
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function isEditableFocusedOutside(root: HTMLElement | null): boolean {
  const active = document.activeElement as HTMLElement | null;
  if (!active || (root && root.contains(active))) return false;
  const tag = active.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || active.isContentEditable;
}

function readViewportMetrics(root: HTMLElement | null): ViewportMetrics {
  const vv = window.visualViewport;
  const width = vv ? vv.width : window.innerWidth;
  const height = vv ? vv.height : window.innerHeight;
  const offsetTop = vv ? vv.offsetTop : 0;
  const offsetLeft = vv ? vv.offsetLeft : 0;
  const heightDelta = window.innerHeight - height;
  const virtualKeyboardOpen = heightDelta > 120 && isEditableFocusedOutside(root);

  return {
    width,
    height,
    offsetTop,
    offsetLeft,
    safeTop: readPxVar(root, '--fd-sat'),
    safeBottom: readPxVar(root, '--fd-sab'),
    safeLeft: readPxVar(root, '--fd-sal'),
    safeRight: readPxVar(root, '--fd-sar'),
    virtualKeyboardOpen,
  };
}

export function FloatingDiscover({ suppressed = false }: { suppressed?: boolean }) {
  const { profile } = useSession();
  const { path } = useRoute();
  const [viewState, setViewState] = useState<FloatingDiscoverState>('closed');
  const [hasLoadedWidget, setHasLoadedWidget] = useState(false);
  const [turnCount, setTurnCount] = useState(0);
  const [isThinking, setIsThinking] = useState(false);
  const [welcomeVisible, setWelcomeVisible] = useState(false);
  const [sessionResetKey, setSessionResetKey] = useState(0);

  // Preferencia geométrica del launcher y estado de posicionamiento inteligente
  const [preference, setPreference] = useState<LauncherPreference>(() => loadLauncherPreference());
  const [placement, setPlacement] = useState<LauncherPlacement | null>(null);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [statusAnnouncement, setStatusAnnouncement] = useState('');

  const rootRef = useRef<HTMLDivElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const pillSizeRef = useRef<{ width: number; height: number }>({ width: 214, height: 56 });
  const dragSessionRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  } | null>(null);
  const placementRef = useRef<LauncherPlacement | null>(null);
  placementRef.current = placement;
  const suppressNextClickRef = useRef(false);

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

  const isExpandedOrOpen = viewState === 'open' || viewState === 'expanded';
  const isCustomPosition = !isDefaultPreference(preference);

  // Medir obstáculos del DOM y recalcular la posición segura del launcher
  const measureAndPlace = useCallback(() => {
    if (typeof window === 'undefined' || suppressed || isExpandedOrOpen) return;

    const root = rootRef.current;
    const viewport = readViewportMetrics(root);

    // Capturar tamaño real del pill cuando está en modo completo
    const btn = launcherRef.current;
    if (btn && !btn.classList.contains('fd-launcher--compact')) {
      const rect = btn.getBoundingClientRect();
      if (rect.width >= 120 && rect.height >= 44) {
        pillSizeRef.current = { width: Math.ceil(rect.width), height: Math.ceil(rect.height) };
      }
    }

    // Header fijo superior
    let topChromeBottom = 0;
    const chrome = document.querySelector('.chrome');
    if (chrome && isElementVisible(chrome)) {
      const r = chrome.getBoundingClientRect();
      if (r.top <= 4 && r.bottom > 0) topChromeBottom = r.bottom;
    }

    // Barras inferiores de compra / acciones fijas
    const obstacles: RectLike[] = [];
    let hasBottomBar = false;
    document.querySelectorAll(BOTTOM_BAR_SELECTORS).forEach((el) => {
      if (root && root.contains(el)) return;
      if (isElementVisible(el)) {
        obstacles.push(toRectLike(el.getBoundingClientRect()));
        hasBottomBar = true;
      }
    });

    // Overlays bloqueantes activos (panel móvil de entradas, hoja de filtros, modales, drawers)
    let hasBlockingOverlay = false;
    const overlays = document.querySelectorAll(BLOCKING_OVERLAY_SELECTORS);
    for (const el of overlays) {
      if (root && root.contains(el)) continue;
      if (isElementVisible(el)) {
        hasBlockingOverlay = true;
        break;
      }
    }

    const next = computeLauncherPlacement({
      viewport,
      launcherSize: {
        pillWidth: pillSizeRef.current.width,
        pillHeight: pillSizeRef.current.height,
        compactSize: 52,
      },
      preference,
      obstacles,
      topChromeBottom,
      hasBottomBar,
      hasBlockingOverlay,
    });

    setPlacement((prev) => {
      if (
        prev &&
        prev.x === next.x &&
        prev.y === next.y &&
        prev.width === next.width &&
        prev.height === next.height &&
        prev.edge === next.edge &&
        prev.compact === next.compact &&
        prev.hidden === next.hidden &&
        prev.reason === next.reason
      ) {
        return prev;
      }
      return next;
    });
  }, [suppressed, isExpandedOrOpen, preference]);

  useLayoutEffect(() => {
    measureAndPlace();
  }, [measureAndPlace, path]);

  useEffect(() => {
    if (typeof window === 'undefined' || suppressed || isExpandedOrOpen) return;

    let rafId = 0;
    const schedule = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        measureAndPlace();
      });
    };

    const observer = new MutationObserver(schedule);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['class', 'open', 'data-open', 'aria-modal', 'style', 'hidden'],
    });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(schedule);
      ro.observe(document.body);
    }

    const vv = window.visualViewport;
    vv?.addEventListener('resize', schedule);
    vv?.addEventListener('scroll', schedule);
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    window.addEventListener('focusin', schedule);
    window.addEventListener('focusout', schedule);

    // Revalidación tras render diferido de páginas lazy (p.ej. EventDetail con .mobilebar)
    const settleTimer = window.setTimeout(schedule, 120);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(settleTimer);
      observer.disconnect();
      ro?.disconnect();
      vv?.removeEventListener('resize', schedule);
      vv?.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('orientationchange', schedule);
      window.removeEventListener('focusin', schedule);
      window.removeEventListener('focusout', schedule);
    };
  }, [measureAndPlace, suppressed, isExpandedOrOpen, path]);

  // Mensaje de bienvenida discreto y temporal (nunca abre automáticamente el chat ni aparece en modo compacto/oculto)
  useEffect(() => {
    if (suppressed || viewState !== 'closed' || hasLoadedWidget || placement?.compact || placement?.hidden || isDragging) {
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
  }, [suppressed, viewState, hasLoadedWidget, placement?.compact, placement?.hidden, isDragging]);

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
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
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

  const handleResetPosition = useCallback(() => {
    clearLauncherPreference();
    setPreference({ ...DEFAULT_LAUNCHER_PREFERENCE });
    setStatusAnnouncement('Posición de Discover restablecida a la esquina inferior derecha.');
  }, []);

  // Arrastre táctil y con mouse + acoplamiento magnético a los bordes laterales (listeners globales en window durante el gesto)
  const handlePointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const currentPlacement = placementRef.current;
    if (!currentPlacement || currentPlacement.hidden) return;

    const session = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: currentPlacement.x,
      originY: currentPlacement.y,
      lastX: currentPlacement.x,
      lastY: currentPlacement.y,
      moved: false,
    };
    dragSessionRef.current = session;

    const onWindowMove = (ev: PointerEvent) => {
      if (ev.pointerId !== session.pointerId) return;
      const activePlacement = placementRef.current;
      if (!activePlacement) return;

      const dx = ev.clientX - session.startX;
      const dy = ev.clientY - session.startY;
      if (!session.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) {
        return;
      }

      if (!session.moved) {
        session.moved = true;
        setIsDragging(true);
        setWelcomeVisible(false);
      }

      const viewport = readViewportMetrics(rootRef.current);
      const minX = viewport.offsetLeft + viewport.safeLeft + 8;
      const maxX = Math.max(minX, viewport.offsetLeft + viewport.width - viewport.safeRight - 8 - activePlacement.width);
      const nextX = Math.round(Math.min(Math.max(session.originX + dx, minX), maxX));
      const nextY = Math.round(Math.min(Math.max(session.originY + dy, activePlacement.safeMinY), activePlacement.safeMaxY));
      session.lastX = nextX;
      session.lastY = nextY;
      setDragPos({ x: nextX, y: nextY });
    };

    const onWindowEnd = (ev: PointerEvent) => {
      if (ev.pointerId !== session.pointerId) return;
      window.removeEventListener('pointermove', onWindowMove);
      window.removeEventListener('pointerup', onWindowEnd);
      window.removeEventListener('pointercancel', onWindowEnd);
      dragSessionRef.current = null;

      if (!session.moved) return;

      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 100);

      const activePlacement = placementRef.current;
      if (activePlacement) {
        const viewport = readViewportMetrics(rootRef.current);
        const nextPref = snapToNearestEdge(
          session.lastX,
          session.lastY,
          activePlacement.width,
          viewport,
          activePlacement.safeMinY,
          activePlacement.safeMaxY,
        );
        saveLauncherPreference(nextPref);
        setPreference(nextPref);
        setStatusAnnouncement(
          `Discover acoplado al borde ${nextPref.edge === 'left' ? 'izquierdo' : 'derecho'}.`,
        );
      }

      setIsDragging(false);
      setDragPos(null);
    };

    window.addEventListener('pointermove', onWindowMove);
    window.addEventListener('pointerup', onWindowEnd);
    window.addEventListener('pointercancel', onWindowEnd);
  };

  // Accesibilidad por teclado: mover con flechas y restablecer con R / 0
  const handleLauncherKeyDown = (e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;

    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      const delta = e.key === 'ArrowUp' ? -0.1 : 0.1;
      const nextPref: LauncherPreference = {
        edge: preference.edge,
        yRatio: Math.min(1, Math.max(0, Number((preference.yRatio + delta).toFixed(2)))),
      };
      saveLauncherPreference(nextPref);
      setPreference(nextPref);
      setStatusAnnouncement('Posición vertical de Discover ajustada.');
      return;
    }

    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const nextEdge = e.key === 'ArrowLeft' ? 'left' : 'right';
      const nextPref: LauncherPreference = { edge: nextEdge, yRatio: preference.yRatio };
      saveLauncherPreference(nextPref);
      setPreference(nextPref);
      setStatusAnnouncement(`Discover acoplado al borde ${nextEdge === 'left' ? 'izquierdo' : 'derecho'}.`);
      return;
    }

    if (e.key === 'r' || e.key === 'R' || e.key === '0') {
      e.preventDefault();
      handleResetPosition();
    }
  };

  const activeX = dragPos?.x ?? placement?.x;
  const activeY = dragPos?.y ?? placement?.y;
  const isCompact = Boolean(placement?.compact);
  const isTemporarilyHidden = Boolean(placement?.hidden);
  const effectiveEdge = placement?.edge ?? preference.edge;

  const launcherWrapStyle =
    typeof activeX === 'number' && typeof activeY === 'number'
      ? {
          left: '0px',
          top: '0px',
          transform: `translate3d(${activeX}px, ${activeY}px, 0)`,
        }
      : undefined;

  return (
    <div
      ref={rootRef}
      className="fd-root"
      data-fd-state={viewState}
      data-fd-suppressed={suppressed ? 'true' : 'false'}
      data-fd-edge={effectiveEdge}
      data-fd-compact={isCompact ? 'true' : 'false'}
      data-fd-hidden={isTemporarilyHidden ? 'true' : 'false'}
      data-fd-reason={placement?.reason ?? 'normal'}
    >
      <span className="sr-only" role="status" aria-live="polite">
        {statusAnnouncement}
      </span>

      {/* Launcher adaptable y arrastrable con acoplamiento magnético y prevención automática de colisiones */}
      {!suppressed && !isExpandedOrOpen && !isTemporarilyHidden && (
        <div
          className={`fd-launcher-wrap ${isDragging ? 'is-dragging' : ''} ${isCompact ? 'is-compact' : ''} ${effectiveEdge === 'left' ? 'is-left' : 'is-right'}`}
          style={launcherWrapStyle}
        >
          {welcomeVisible && viewState === 'closed' && !isCompact && (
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

          <div className="fd-launcher-controls">
            {isCustomPosition && (
              <button
                type="button"
                className="fd-reset-btn"
                onClick={handleResetPosition}
                aria-label="Restablecer posición de Discover"
                title="Restablecer posición (tecla R)"
              >
                ↺
              </button>
            )}

            <button
              ref={launcherRef}
              type="button"
              className={`fd-launcher ${viewState === 'minimized' ? 'fd-launcher--minimized' : ''} ${isCompact ? 'fd-launcher--compact' : ''} ${isDragging ? 'fd-launcher--dragging' : ''}`}
              onClick={openAssistant}
              onPointerDown={handlePointerDown}
              onKeyDown={handleLauncherKeyDown}
              aria-haspopup="dialog"
              aria-expanded={false}
              aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight R"
              aria-label={
                viewState === 'minimized'
                  ? `Reabrir AFORO Discover (${turnCount} ${turnCount === 1 ? 'consulta' : 'consultas'}). Arrastra o usa flechas para mover; pulsa R para restablecer posición.`
                  : 'Abrir AFORO Discover, asistente inteligente de eventos. Arrastra o usa flechas para mover; pulsa R para restablecer posición.'
              }
            >
              <span className="fd-launcher__orb" aria-hidden="true">
                <DiscoverMark size={isCompact ? 24 : 22} loading={isThinking} />
              </span>
              {!isCompact && (
                <>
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
                </>
              )}
            </button>
          </div>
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
            isCustomPosition={isCustomPosition}
            onResetPosition={handleResetPosition}
          />
        </Suspense>
      )}
    </div>
  );
}
