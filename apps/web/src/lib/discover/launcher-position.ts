/**
 * AFORO 045 — Motor de posicionamiento inteligente, acoplamiento magnético y
 * prevención automática de superposiciones para el launcher flotante de Discover.
 *
 * Persiste únicamente la preferencia geométrica ({ edge, yRatio }) del launcher
 * en almacenamiento local. Nunca persiste conversaciones ni datos de sesión.
 */

export type LauncherEdge = 'left' | 'right';

export interface LauncherPreference {
  edge: LauncherEdge;
  /** Posición vertical normalizada [0 = arriba del área segura, 1 = abajo del área segura]. */
  yRatio: number;
}

export interface RectLike {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
}

export interface ViewportMetrics {
  width: number;
  height: number;
  offsetTop: number;
  offsetLeft: number;
  safeTop: number;
  safeBottom: number;
  safeLeft: number;
  safeRight: number;
  virtualKeyboardOpen: boolean;
}

export interface LauncherSize {
  pillWidth: number;
  pillHeight: number;
  compactSize: number;
}

export interface LauncherLayoutInput {
  viewport: ViewportMetrics;
  launcherSize: LauncherSize;
  preference: LauncherPreference;
  /** Obstáculos rectangulares visibles (barras inferiores, botones fijos, etc.). */
  obstacles: RectLike[];
  /** Límite inferior del header fijo superior (en px del viewport). */
  topChromeBottom: number;
  /** Indica si existe una barra inferior fija de compra o acción prioritaria. */
  hasBottomBar: boolean;
  /** Indica si un modal, drawer, hoja de filtros o panel de entradas bloqueante está abierto. */
  hasBlockingOverlay: boolean;
}

export type PlacementReason =
  | 'normal'
  | 'above-bottom-bar'
  | 'compact-space'
  | 'hidden-no-safe-space'
  | 'hidden-overlay'
  | 'hidden-keyboard';

export interface LauncherPlacement {
  x: number;
  y: number;
  width: number;
  height: number;
  edge: LauncherEdge;
  compact: boolean;
  hidden: boolean;
  safeMinY: number;
  safeMaxY: number;
  reason: PlacementReason;
}

export const DEFAULT_LAUNCHER_PREFERENCE: LauncherPreference = {
  edge: 'right',
  yRatio: 1,
};

export const LAUNCHER_STORAGE_KEY = 'aforo:discover-launcher-pos:v1';
export const DRAG_THRESHOLD_PX = 8;
export const MIN_TOUCH_TARGET_PX = 44;

export function clamp(value: number, min: number, max: number): number {
  if (max < min) return min;
  return Math.min(Math.max(value, min), max);
}

export function rectsOverlap(a: RectLike, b: RectLike, margin = 0): boolean {
  return !(
    a.right + margin <= b.left ||
    a.left - margin >= b.right ||
    a.bottom + margin <= b.top ||
    a.top - margin >= b.bottom
  );
}

export function isDefaultPreference(pref: LauncherPreference): boolean {
  return pref.edge === DEFAULT_LAUNCHER_PREFERENCE.edge && Math.abs(pref.yRatio - DEFAULT_LAUNCHER_PREFERENCE.yRatio) < 0.02;
}

export function loadLauncherPreference(): LauncherPreference {
  if (typeof window === 'undefined') return { ...DEFAULT_LAUNCHER_PREFERENCE };
  try {
    const raw = window.localStorage.getItem(LAUNCHER_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_LAUNCHER_PREFERENCE };
    const parsed = JSON.parse(raw) as Partial<LauncherPreference>;
    const edge: LauncherEdge = parsed.edge === 'left' ? 'left' : 'right';
    const yRatio = typeof parsed.yRatio === 'number' && Number.isFinite(parsed.yRatio)
      ? clamp(parsed.yRatio, 0, 1)
      : 1;
    return { edge, yRatio };
  } catch {
    return { ...DEFAULT_LAUNCHER_PREFERENCE };
  }
}

export function saveLauncherPreference(pref: LauncherPreference): void {
  if (typeof window === 'undefined') return;
  try {
    const safe: LauncherPreference = {
      edge: pref.edge === 'left' ? 'left' : 'right',
      yRatio: clamp(pref.yRatio, 0, 1),
    };
    window.localStorage.setItem(LAUNCHER_STORAGE_KEY, JSON.stringify(safe));
  } catch {
    // Ignorar en navegación privada o entornos sin almacenamiento
  }
}

export function clearLauncherPreference(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(LAUNCHER_STORAGE_KEY);
  } catch {
    // Ignorar en entornos restringidos
  }
}

function makeRect(x: number, y: number, width: number, height: number): RectLike {
  return { left: x, top: y, right: x + width, bottom: y + height, width, height };
}

function edgeX(edge: LauncherEdge, width: number, viewport: ViewportMetrics, margin: number): number {
  const minX = viewport.offsetLeft + viewport.safeLeft + margin;
  const maxX = Math.max(minX, viewport.offsetLeft + viewport.width - viewport.safeRight - margin - width);
  return edge === 'left' ? minX : maxX;
}

function findSafeY(
  x: number,
  preferredY: number,
  width: number,
  height: number,
  safeMinY: number,
  safeMaxY: number,
  obstacles: RectLike[],
  gap: number,
): number | null {
  if (safeMaxY < safeMinY) return null;

  const isFree = (candidateY: number) => {
    const box = makeRect(x, candidateY, width, height);
    return !obstacles.some((ob) => rectsOverlap(box, ob, gap));
  };

  const clampedPref = clamp(preferredY, safeMinY, safeMaxY);
  if (isFree(clampedPref)) return clampedPref;

  // Generar candidatos inmediatos arriba y abajo de cada obstáculo que intersecta la columna X
  const candidates = new Set<number>([safeMinY, safeMaxY]);
  for (const ob of obstacles) {
    const above = ob.top - gap - height;
    const below = ob.bottom + gap;
    if (above >= safeMinY && above <= safeMaxY) candidates.add(above);
    if (below >= safeMinY && below <= safeMaxY) candidates.add(below);
  }

  // Elegir el candidato libre más cercano a la preferencia del usuario
  let best: number | null = null;
  let bestDist = Infinity;
  for (const cand of candidates) {
    if (isFree(cand)) {
      const dist = Math.abs(cand - clampedPref);
      if (dist < bestDist) {
        bestDist = dist;
        best = cand;
      }
    }
  }
  return best;
}

export function computeLauncherPlacement(input: LauncherLayoutInput): LauncherPlacement {
  const { viewport, launcherSize, preference, obstacles, topChromeBottom, hasBottomBar, hasBlockingOverlay } = input;
  const compactSize = Math.max(MIN_TOUCH_TARGET_PX, Math.round(launcherSize.compactSize));
  const pillWidth = Math.max(compactSize, Math.round(launcherSize.pillWidth));
  const pillHeight = Math.max(MIN_TOUCH_TARGET_PX, Math.round(launcherSize.pillHeight));

  const isMobileOrTablet = viewport.width < 1020;
  const edgeMargin = viewport.width <= 768 ? 12 : 20;
  const obstacleGap = 12;

  const safeMinY = Math.round(
    Math.max(viewport.offsetTop + viewport.safeTop + edgeMargin, topChromeBottom + 12),
  );
  const rawBottomLimit = Math.round(
    viewport.offsetTop + viewport.height - viewport.safeBottom - edgeMargin,
  );

  // Si hay un overlay prioritario bloqueante o teclado virtual activo, ocultar temporalmente sin borrar preferencia
  if (hasBlockingOverlay) {
    const x = Math.round(edgeX(preference.edge, compactSize, viewport, edgeMargin));
    return {
      x,
      y: safeMinY,
      width: compactSize,
      height: compactSize,
      edge: preference.edge,
      compact: true,
      hidden: true,
      safeMinY,
      safeMaxY: Math.max(safeMinY, rawBottomLimit - compactSize),
      reason: 'hidden-overlay',
    };
  }

  if (viewport.virtualKeyboardOpen) {
    const x = Math.round(edgeX(preference.edge, compactSize, viewport, edgeMargin));
    return {
      x,
      y: safeMinY,
      width: compactSize,
      height: compactSize,
      edge: preference.edge,
      compact: true,
      hidden: true,
      safeMinY,
      safeMaxY: Math.max(safeMinY, rawBottomLimit - compactSize),
      reason: 'hidden-keyboard',
    };
  }

  // Calcular techo de barras inferiores que cruzan horizontalmente el área baja
  let effectiveBottomLimit = rawBottomLimit;
  for (const ob of obstacles) {
    const isBottomBand = ob.bottom >= viewport.offsetTop + viewport.height - 160 && ob.width >= viewport.width * 0.45;
    if (isBottomBand) {
      effectiveBottomLimit = Math.min(effectiveBottomLimit, Math.round(ob.top - obstacleGap));
    }
  }

  // Determinar si conviene modo circular compacto (>= 44x44):
  // - Siempre que exista barra inferior de compra en móvil/tablet (< 1020px)
  // - O en pantallas muy estrechas (<= 380px) o baja altura (orientación horizontal <= 480px)
  // - O cuando el pill completo ocupa más del 52% del ancho disponible
  const availableWidth = viewport.width - viewport.safeLeft - viewport.safeRight - edgeMargin * 2;
  const tightSpace =
    (hasBottomBar && isMobileOrTablet) ||
    viewport.width <= 380 ||
    viewport.height <= 480 ||
    pillWidth > availableWidth * 0.55;

  const tryPlace = (compact: boolean, edge: LauncherEdge) => {
    const width = compact ? compactSize : pillWidth;
    const height = compact ? compactSize : pillHeight;
    const safeMaxY = Math.round(effectiveBottomLimit - height);
    if (safeMaxY < safeMinY) return null;

    const x = Math.round(edgeX(edge, width, viewport, edgeMargin));
    const preferredY = safeMinY + clamp(preference.yRatio, 0, 1) * (safeMaxY - safeMinY);
    const y = findSafeY(x, preferredY, width, height, safeMinY, safeMaxY, obstacles, obstacleGap);
    if (y === null) return null;
    return { x, y: Math.round(y), width, height, edge, compact, safeMinY, safeMaxY };
  };

  // 1) Intentar modo elegido (compacto si tightSpace, pill si hay espacio) en borde preferido
  const primary = tryPlace(tightSpace, preference.edge);
  if (primary) {
    return {
      ...primary,
      hidden: false,
      reason: hasBottomBar && isMobileOrTablet ? 'above-bottom-bar' : tightSpace ? 'compact-space' : 'normal',
    };
  }

  // 2) Si pill completo no cupo, degradar a compacto circular en borde preferido
  if (!tightSpace) {
    const fallbackCompact = tryPlace(true, preference.edge);
    if (fallbackCompact) {
      return {
        ...fallbackCompact,
        hidden: false,
        reason: 'compact-space',
      };
    }
  }

  // 3) Intentar compacto en el borde opuesto
  const oppositeEdge: LauncherEdge = preference.edge === 'right' ? 'left' : 'right';
  const fallbackOpposite = tryPlace(true, oppositeEdge);
  if (fallbackOpposite) {
    return {
      ...fallbackOpposite,
      hidden: false,
      reason: 'compact-space',
    };
  }

  // 4) No existe posición segura disponible -> ocultar temporalmente conservando preferencia
  const x = Math.round(edgeX(preference.edge, compactSize, viewport, edgeMargin));
  return {
    x,
    y: safeMinY,
    width: compactSize,
    height: compactSize,
    edge: preference.edge,
    compact: true,
    hidden: true,
    safeMinY,
    safeMaxY: safeMinY,
    reason: 'hidden-no-safe-space',
  };
}

export function snapToNearestEdge(
  left: number,
  top: number,
  width: number,
  viewport: ViewportMetrics,
  safeMinY: number,
  safeMaxY: number,
): LauncherPreference {
  const centerX = left + width / 2;
  const midpoint = viewport.offsetLeft + viewport.width / 2;
  const edge: LauncherEdge = centerX < midpoint ? 'left' : 'right';
  const span = safeMaxY - safeMinY;
  const yRatio = span > 1 ? clamp((top - safeMinY) / span, 0, 1) : 1;
  return { edge, yRatio: Number(yRatio.toFixed(4)) };
}
