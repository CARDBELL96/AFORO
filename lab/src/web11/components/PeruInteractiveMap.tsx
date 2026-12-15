import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { PERU_GEO_PROVENANCE, PERU_REGIONS_GEO, type PeruRegionGeo } from '../data/peru-regions-geo';
import type { PeruProvinceGeo } from '../data/peru-provinces-geo';
import { Icon } from './Icon';

interface ViewBoxState {
  x: number;
  y: number;
  w: number;
  h: number;
}

const DEFAULT_VB: ViewBoxState = { x: 0, y: 0, w: 560, h: 760 };
const MIN_W = 115;
const MAX_W = 560;

// Rótulos departamentales visibles a escala nacional (100 %): usan SIEMPRE nombres de DEPARTAMENTOS, jamás capitales.
const NATIONAL_DEPT_LABELS = new Set([
  'piura',
  'loreto',
  'la-libertad',
  'ancash',
  'ucayali',
  'lima-metro',
  'junin',
  'cusco',
  'ayacucho',
  'arequipa',
  'puno',
  'madre-de-dios',
]);

// Nombre corto limpio para etiquetas departamentales sin confundir con nombres de ciudades
function departmentMapLabel(r: PeruRegionGeo): string {
  if (r.id === 'lima-metro') return 'Lima Metro';
  if (r.id === 'lima-prov') return 'Lima Prov.';
  return r.unit;
}

const LABEL_OFFSET: Readonly<Record<string, { dx: number; dy: number; anchor?: 'start' | 'end' }>> = {
  tumbes: { dx: -8, dy: -6, anchor: 'end' },
  piura: { dx: -10, dy: 4, anchor: 'end' },
  lambayeque: { dx: -10, dy: 4, anchor: 'end' },
  cajamarca: { dx: -8, dy: -6, anchor: 'end' },
  amazonas: { dx: 8, dy: -6, anchor: 'start' },
  'san-martin': { dx: 8, dy: 4, anchor: 'start' },
  loreto: { dx: 0, dy: -12, anchor: 'start' },
  'la-libertad': { dx: -10, dy: 4, anchor: 'end' },
  ancash: { dx: -10, dy: 4, anchor: 'end' },
  huanuco: { dx: 8, dy: -5, anchor: 'start' },
  pasco: { dx: 9, dy: -3, anchor: 'start' },
  ucayali: { dx: 8, dy: 4, anchor: 'start' },
  callao: { dx: -12, dy: -8, anchor: 'end' },
  'lima-metro': { dx: -12, dy: 10, anchor: 'end' },
  'lima-prov': { dx: 11, dy: -9, anchor: 'start' },
  junin: { dx: 9, dy: -4, anchor: 'start' },
  huancavelica: { dx: -10, dy: -5, anchor: 'end' },
  ica: { dx: -10, dy: 5, anchor: 'end' },
  ayacucho: { dx: -10, dy: 4, anchor: 'end' },
  apurimac: { dx: 10, dy: -7, anchor: 'start' },
  cusco: { dx: 10, dy: -4, anchor: 'start' },
  'madre-de-dios': { dx: 8, dy: -6, anchor: 'start' },
  arequipa: { dx: -10, dy: 6, anchor: 'end' },
  puno: { dx: 10, dy: 4, anchor: 'start' },
  moquegua: { dx: -9, dy: 6, anchor: 'end' },
  tacna: { dx: 9, dy: 6, anchor: 'start' },
};

const COMPACT_TERRITORY_IDS = ['lima-metro', 'callao', 'lima-prov', 'tumbes'] as const;

export interface PeruInteractiveMapProps {
  selectedUnit: string;
  selectedProvince?: string;
  selectedCity?: string;
  highlightedUnit?: string | null;
  countsByUnit: Readonly<Record<string, number>>;
  countsByCity?: Readonly<Record<string, number>>;
  onSelectUnit: (unit: string) => void;
  onSelectProvince?: (unit: string, province: string, firstCity?: string) => void;
  onSelectCity?: (unit: string, city: string) => void;
  onSearchInArea?: (visibleUnits: string[]) => void;
  areaFilterActive?: boolean;
  onClearAreaFilter?: () => void;
  compact?: boolean;
}

export function PeruInteractiveMap({
  selectedUnit,
  selectedProvince = '',
  selectedCity = '',
  highlightedUnit = null,
  countsByUnit,
  countsByCity = {},
  onSelectUnit,
  onSelectProvince,
  onSelectCity,
  onSearchInArea,
  areaFilterActive = false,
  onClearAreaFilter,
  compact = false,
}: PeruInteractiveMapProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoveredProvId, setHoveredProvId] = useState<string | null>(null);
  const [vb, setVb] = useState<ViewBoxState>(DEFAULT_VB);
  const [dragging, setDragging] = useState(false);
  const [viewMoved, setViewMoved] = useState(false);
  const [provinces, setProvinces] = useState<readonly PeruProvinceGeo[] | null>(null);

  const vbRef = useRef<ViewBoxState>(DEFAULT_VB);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; startVb: ViewBoxState }>({
    active: false,
    startX: 0,
    startY: 0,
    startVb: DEFAULT_VB,
  });

  const activeRegion = useMemo(
    () => PERU_REGIONS_GEO.find((r) => r.unit === selectedUnit) ?? null,
    [selectedUnit],
  );

  // Carga diferida de las 197 provincias verificadas INEI al ingresar a un departamento (Nivel 2/3/4)
  useEffect(() => {
    if (compact || !activeRegion || provinces) return;
    let alive = true;
    void import('../data/peru-provinces-geo').then((mod) => {
      if (alive) setProvinces(mod.PERU_PROVINCES_GEO);
    });
    return () => {
      alive = false;
    };
  }, [compact, activeRegion, provinces]);

  const activeProvinces = useMemo(() => {
    if (!activeRegion || !provinces) return [];
    return provinces.filter((p) => p.unit === activeRegion.unit);
  }, [activeRegion, provinces]);

  const activeProvinceForCity = useMemo(() => {
    if ((!selectedProvince && !selectedCity) || !activeProvinces.length) return null;
    const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const targetProv = selectedProvince ? norm(selectedProvince) : '';
    const targetCity = selectedCity ? norm(selectedCity) : '';
    return (
      activeProvinces.find(
        (p) =>
          (targetProv && norm(p.name) === targetProv) ||
          (targetCity && (p.cities.some((c) => norm(c) === targetCity) || norm(p.name) === targetCity)),
      ) ?? null
    );
  }, [selectedProvince, selectedCity, activeProvinces]);

  const hoveredRegion = useMemo(
    () => (hoveredId ? PERU_REGIONS_GEO.find((r) => r.id === hoveredId) ?? null : null),
    [hoveredId],
  );
  const hoveredProv = useMemo(
    () => (hoveredProvId ? activeProvinces.find((p) => p.id === hoveredProvId) ?? null : null),
    [hoveredProvId, activeProvinces],
  );
  const inspected = hoveredRegion ?? activeRegion;

  const clampVb = useCallback((next: ViewBoxState): ViewBoxState => {
    const w = Math.max(MIN_W, Math.min(MAX_W, next.w));
    const h = (w / DEFAULT_VB.w) * DEFAULT_VB.h;
    const x = Math.max(-40, Math.min(DEFAULT_VB.w - w + 40, next.x));
    const y = Math.max(-40, Math.min(DEFAULT_VB.h - h + 40, next.y));
    return { x, y, w, h };
  }, []);

  const animateViewBox = useCallback(
    (targetRaw: ViewBoxState) => {
      const target = clampVb(targetRaw);
      const reduced =
        typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced) {
        vbRef.current = target;
        setVb(target);
        return;
      }

      const proxy = { ...vbRef.current };
      void import('gsap').then(({ gsap }) => {
        gsap.to(proxy, {
          x: target.x,
          y: target.y,
          w: target.w,
          h: target.h,
          duration: 0.7,
          ease: 'power3.out',
          overwrite: true,
          onUpdate: () => {
            const cur = { x: proxy.x, y: proxy.y, w: proxy.w, h: proxy.h };
            vbRef.current = cur;
            setVb(cur);
          },
        });
      });
    },
    [clampVb],
  );

  // Transición suave de cámara por nivel: Perú -> Departamento -> Provincia/Ciudad
  useEffect(() => {
    if (compact) return;
    setViewMoved(false);
    if (activeProvinceForCity) {
      const b = activeProvinceForCity.bbox;
      const pad = Math.max(36, Math.max(b.w, b.h) * 0.95);
      const targetW = Math.max(125, Math.min(250, Math.max(b.w + pad * 2, (b.h + pad * 2) * (DEFAULT_VB.w / DEFAULT_VB.h))));
      const targetH = (targetW / DEFAULT_VB.w) * DEFAULT_VB.h;
      animateViewBox({ x: activeProvinceForCity.cx - targetW / 2, y: activeProvinceForCity.cy - targetH / 2, w: targetW, h: targetH });
      return;
    }
    if (!activeRegion) {
      animateViewBox(DEFAULT_VB);
      return;
    }
    const pad = Math.max(46, Math.max(activeRegion.bbox.w, activeRegion.bbox.h) * 0.65);
    const targetW = Math.max(
      155,
      Math.min(
        325,
        Math.max(activeRegion.bbox.w + pad * 2, (activeRegion.bbox.h + pad * 2) * (DEFAULT_VB.w / DEFAULT_VB.h)),
      ),
    );
    const targetH = (targetW / DEFAULT_VB.w) * DEFAULT_VB.h;
    animateViewBox({
      x: activeRegion.cx - targetW / 2,
      y: activeRegion.cy - targetH / 2,
      w: targetW,
      h: targetH,
    });
  }, [activeRegion, activeProvinceForCity, compact, animateViewBox]);

  const zoomBy = (factor: number) => {
    const cur = vbRef.current;
    const nextW = Math.max(MIN_W, Math.min(MAX_W, cur.w * factor));
    const nextH = (nextW / DEFAULT_VB.w) * DEFAULT_VB.h;
    animateViewBox({
      x: cur.x + (cur.w - nextW) / 2,
      y: cur.y + (cur.h - nextH) / 2,
      w: nextW,
      h: nextH,
    });
    setViewMoved(true);
  };

  const resetView = () => {
    animateViewBox(DEFAULT_VB);
    setViewMoved(false);
    onClearAreaFilter?.();
  };

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (compact || e.button !== 0) return;
    if ((e.target as Element).closest('[data-region-path], [data-province-path]')) return;
    e.preventDefault();
    setDragging(true);
    dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, startVb: { ...vbRef.current } };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current.active || !svgRef.current) return;
    e.preventDefault();
    const rect = svgRef.current.getBoundingClientRect();
    const dx = ((e.clientX - dragRef.current.startX) / rect.width) * dragRef.current.startVb.w;
    const dy = ((e.clientY - dragRef.current.startY) / rect.height) * dragRef.current.startVb.h;
    const next = clampVb({
      ...dragRef.current.startVb,
      x: dragRef.current.startVb.x - dx,
      y: dragRef.current.startVb.y - dy,
    });
    vbRef.current = next;
    setVb(next);
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) setViewMoved(true);
  };

  const onPointerUp = () => {
    dragRef.current.active = false;
    setDragging(false);
  };

  const triggerSearchInArea = () => {
    if (!onSearchInArea) return;
    const cur = vbRef.current;
    const visibleUnits = PERU_REGIONS_GEO.filter((r) => {
      const overlapX = r.bbox.x + r.bbox.w >= cur.x && r.bbox.x <= cur.x + cur.w;
      const overlapY = r.bbox.y + r.bbox.h >= cur.y && r.bbox.y <= cur.y + cur.h;
      return overlapX && overlapY;
    }).map((r) => r.unit);
    onSearchInArea(visibleUnits);
    setViewMoved(false);
  };

  const handleRegionKey = (e: KeyboardEvent<SVGPathElement>, region: PeruRegionGeo) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelectUnit(region.unit);
    }
  };

  const handleProvinceClick = (prov: PeruProvinceGeo) => {
    if (onSelectProvince) {
      onSelectProvince(prov.unit, prov.name, prov.cities[0]);
    } else if (prov.cities.length > 0 && onSelectCity) {
      onSelectCity(prov.unit, prov.cities[0]!);
    } else {
      onSelectUnit(prov.unit);
    }
  };

  const zoomPercent = Math.round((DEFAULT_VB.w / vb.w) * 100);
  const showProvincialLayer = !compact && Boolean(activeRegion) && activeProvinces.length > 0;
  // Factor inverso al zoom del viewBox para mantener píldoras, trazos y etiquetas con tamaño visual constante
  const inv = Math.max(0.18, Math.min(1.05, vb.w / DEFAULT_VB.w));
  const natScale = Math.max(0.45, Math.min(1, vb.w / DEFAULT_VB.w));

  // Selección sin superposiciones de etiquetas provinciales (prioriza activa > hover > con eventos > mayor área)
  const visibleProvLabels = useMemo(() => {
    if (!showProvincialLayer) return new Set<string>();
    const fontSize = 9.2 * inv;
    const placed: Array<{ x0: number; y0: number; x1: number; y1: number }> = [];
    const allowed = new Set<string>();

    const ranked = [...activeProvinces].sort((a, b) => {
      const aAct = activeProvinceForCity?.id === a.id || hoveredProvId === a.id ? 1 : 0;
      const bAct = activeProvinceForCity?.id === b.id || hoveredProvId === b.id ? 1 : 0;
      if (aAct !== bAct) return bAct - aAct;
      const aEv = a.cities.reduce((s, c) => s + (countsByCity[c] ?? 0), 0);
      const bEv = b.cities.reduce((s, c) => s + (countsByCity[c] ?? 0), 0);
      if ((aEv > 0) !== (bEv > 0)) return bEv > 0 ? 1 : -1;
      return b.bbox.w * b.bbox.h - a.bbox.w * a.bbox.h;
    });

    for (const prov of ranked) {
      const provEv = prov.cities.reduce((s, c) => s + (countsByCity[c] ?? 0), 0);
      const isForce = activeProvinceForCity?.id === prov.id || hoveredProvId === prov.id;
      const text = prov.cities[0] && prov.cities[0] !== prov.name ? `${prov.name} · ${prov.cities[0]}` : prov.name;
      const w = Math.max(24 * inv, text.length * fontSize * 0.62) + 6 * inv;
      const h = fontSize * 1.55 + (provEv > 0 ? 16 * inv : 0);
      const cy = prov.cy + (provEv > 0 ? 15 * inv : 0);
      const box = { x0: prov.cx - w / 2, x1: prov.cx + w / 2, y0: cy - h / 2, y1: cy + h / 2 };
      const collides = placed.some(
        (p) => !(box.x1 < p.x0 || box.x0 > p.x1 || box.y1 < p.y0 || box.y0 > p.y1),
      );
      if (isForce || !collides) {
        allowed.add(prov.id);
        placed.push(box);
      }
    }
    return allowed;
  }, [showProvincialLayer, activeProvinces, activeProvinceForCity, hoveredProvId, countsByCity, inv]);

  return (
    <div className={`w12-map w14-map ${compact ? 'w12-map--compact' : ''} ${dragging ? 'is-dragging' : ''}`}>
      {!compact && (
        <div className="w12-map__toolbar">
          <div className="w12-map__quick" role="group" aria-label="Acceso rápido a territorios compactos">
            {COMPACT_TERRITORY_IDS.map((cid) => {
              const r = PERU_REGIONS_GEO.find((g) => g.id === cid);
              if (!r) return null;
              const isSel = selectedUnit === r.unit;
              return (
                <button
                  key={r.id}
                  type="button"
                  className={`w12-map__chip ${isSel ? 'is-on' : ''}`}
                  aria-pressed={isSel}
                  onClick={() => onSelectUnit(isSel ? '' : r.unit)}
                >
                  {r.unit} <b>{countsByUnit[r.unit] ?? 0}</b>
                </button>
              );
            })}
          </div>

          <div className="w12-map__zoom" role="group" aria-label="Controles de zoom del mapa">
            <button type="button" className="w12-map__zoom-btn" onClick={() => zoomBy(0.74)} aria-label="Acercar mapa">
              +
            </button>
            <span className="w12-map__zoom-val" aria-live="polite">{zoomPercent}%</span>
            <button type="button" className="w12-map__zoom-btn" onClick={() => zoomBy(1.34)} aria-label="Alejar mapa">
              −
            </button>
            <button
              type="button"
              className="w12-map__zoom-reset"
              onClick={() => {
                onSelectUnit('');
                resetView();
              }}
            >
              Perú
            </button>
          </div>
        </div>
      )}

      <div className="w12-map__stage">
        {/* Botón estilo Airbnb «Buscar en esta zona» al mover o hacer zoom */}
        {!compact && onSearchInArea && (viewMoved || areaFilterActive) && (
          <div className="w14-map__area-bar">
            {viewMoved && (
              <button type="button" className="w14-map__area-btn" onClick={triggerSearchInArea}>
                <Icon name="search" size={14} /> Buscar en esta zona
              </button>
            )}
            {areaFilterActive && onClearAreaFilter && (
              <button type="button" className="w14-map__area-clear" onClick={onClearAreaFilter}>
                Quitar filtro de zona ×
              </button>
            )}
          </div>
        )}

        <svg
          ref={svgRef}
          className="w12-map__svg"
          viewBox={`${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${vb.h.toFixed(1)}`}
          role="group"
          aria-label="Mapa interactivo del Perú (24 departamentos y Callao; 26 unidades internas AFORO)"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <defs>
            <pattern id="w12-topo-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(244,240,232,0.055)" strokeWidth="0.7" />
              <circle cx="0" cy="0" r="1" fill="rgba(216,243,106,0.14)" />
            </pattern>
            <radialGradient id="w12-gold-ambient" cx="46%" cy="54%" r="54%">
              <stop offset="0%" stopColor="rgba(255, 168, 76, 0.2)" />
              <stop offset="55%" stopColor="rgba(255, 85, 56, 0.08)" />
              <stop offset="100%" stopColor="rgba(16, 17, 20, 0)" />
            </radialGradient>
            <linearGradient id="w12-relief-base" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#26252b" />
              <stop offset="52%" stopColor="#1c1b20" />
              <stop offset="100%" stopColor="#141418" />
            </linearGradient>
            <linearGradient id="w12-relief-gold" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#4c381c" />
              <stop offset="55%" stopColor="#2e2418" />
              <stop offset="100%" stopColor="#1b1815" />
            </linearGradient>
            <filter id="w12-peru-glow" x="-15%" y="-10%" width="130%" height="120%">
              <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#ff8a38" floodOpacity="0.4" />
            </filter>
          </defs>

          <rect x="-120" y="-120" width="800" height="1000" fill="url(#w12-topo-grid)" />
          <rect x="0" y="0" width="560" height="760" fill="url(#w12-gold-ambient)" />

          {/* Silueta nacional con halo topográfico dorado */}
          <g filter="url(#w12-peru-glow)" aria-hidden="true">
            {PERU_REGIONS_GEO.map((r) => (
              <path key={`glow-${r.id}`} d={r.d} fill="#18191e" stroke="#f0a850" strokeWidth="1.15" opacity="0.52" />
            ))}
          </g>

          {/* Capa base: 24 departamentos + Callao (26 unidades internas AFORO) */}
          <g className="w12-map__regions">
            {PERU_REGIONS_GEO.map((region) => {
              const count = countsByUnit[region.unit] ?? 0;
              const isSelected = selectedUnit === region.unit;
              const isHovered = hoveredId === region.id || highlightedUnit === region.unit;
              return (
                <path
                  key={region.id}
                  data-region-path={region.id}
                  data-unit={region.unit}
                  d={region.d}
                  tabIndex={0}
                  role="button"
                  aria-pressed={isSelected}
                  aria-label={`${region.unit} (${region.ubigeoLabel}): ${count} eventos DEMO disponibles`}
                  className={`w12-map__region ${isSelected ? 'is-selected' : ''} ${isHovered ? 'is-hovered' : ''}`}
                  style={{
                    fill: isSelected
                      ? showProvincialLayer
                        ? 'rgba(216, 243, 106, 0.08)'
                        : 'rgba(216, 243, 106, 0.26)'
                      : isHovered
                        ? 'url(#w12-relief-gold)'
                        : 'url(#w12-relief-base)',
                    stroke: isSelected
                      ? '#D8F36A'
                      : isHovered
                        ? '#FF8A38'
                        : 'rgba(240, 178, 98, 0.4)',
                    strokeWidth: isSelected ? 1.8 : isHovered ? 1.4 : 0.8,
                    opacity: showProvincialLayer && !isSelected ? 0.42 : 1,
                  }}
                  onMouseEnter={() => setHoveredId(region.id)}
                  onMouseLeave={() => setHoveredId((cur) => (cur === region.id ? null : cur))}
                  onFocus={() => setHoveredId(region.id)}
                  onBlur={() => setHoveredId((cur) => (cur === region.id ? null : cur))}
                  onClick={() => onSelectUnit(region.unit)}
                  onKeyDown={(e) => handleRegionKey(e, region)}
                />
              );
            })}
          </g>

          {/* Capa Nivel 2 / Nivel 3: Provincias oficiales INEI del departamento seleccionado */}
          {showProvincialLayer && (
            <g className="w14-map__provinces" aria-label={`Provincias verificadas de ${activeRegion?.unit}`}>
              {activeProvinces.map((prov) => {
                const provEventCount = prov.cities.reduce((sum, c) => sum + (countsByCity[c] ?? 0), 0);
                const isActiveProv = activeProvinceForCity?.id === prov.id;
                const isHovProv = hoveredProvId === prov.id;
                const hasEvents = provEventCount > 0;
                return (
                  <path
                    key={prov.id}
                    data-province-path={prov.id}
                    data-province-name={prov.name}
                    d={prov.d}
                    tabIndex={0}
                    role="button"
                    aria-pressed={isActiveProv}
                    aria-label={`Provincia de ${prov.name} (UBIGEO ${prov.ubigeoProv}): ${provEventCount} eventos DEMO`}
                    className="w14-map__province"
                    style={{
                      fill: isActiveProv
                        ? 'rgba(216, 243, 106, 0.34)'
                        : isHovProv
                          ? 'rgba(255, 85, 56, 0.28)'
                          : hasEvents
                            ? 'rgba(216, 243, 106, 0.14)'
                            : 'rgba(244, 240, 232, 0.04)',
                      stroke: isActiveProv ? '#D8F36A' : isHovProv ? '#FF5538' : 'rgba(244, 240, 232, 0.48)',
                      strokeWidth: (isActiveProv ? 1.9 : isHovProv ? 1.45 : 0.85) * inv,
                    }}
                    onMouseEnter={() => setHoveredProvId(prov.id)}
                    onMouseLeave={() => setHoveredProvId((cur) => (cur === prov.id ? null : cur))}
                    onClick={() => handleProvinceClick(prov)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleProvinceClick(prov);
                      }
                    }}
                  />
                );
              })}
            </g>
          )}

          {/* Marcadores y etiquetas adaptativas por nivel (invariantes al zoom y sin superposiciones) */}
          <g className="w12-map__nodes" aria-hidden="true">
            {showProvincialLayer
              ? activeProvinces.map((prov) => {
                  const provEventCount = prov.cities.reduce((sum, c) => sum + (countsByCity[c] ?? 0), 0);
                  const isActiveProv = activeProvinceForCity?.id === prov.id;
                  const isHovProv = hoveredProvId === prov.id;
                  const showLabel = visibleProvLabels.has(prov.id);
                  const pillW = 24 * inv;
                  const pillH = 15 * inv;
                  const provFont = (isActiveProv || isHovProv ? 10.5 : 9) * inv;
                  const labelText =
                    prov.cities[0] && prov.cities[0] !== prov.name ? `${prov.name} · ${prov.cities[0]}` : prov.name;
                  return (
                    <g key={`pnode-${prov.id}`}>
                      {provEventCount > 0 && (
                        <>
                          <rect
                            x={prov.cx - pillW / 2}
                            y={prov.cy - pillH / 2}
                            width={pillW}
                            height={pillH}
                            rx={pillH / 2}
                            fill={isActiveProv ? '#D8F36A' : '#FF5538'}
                            stroke="#101114"
                            strokeWidth={1.1 * inv}
                          />
                          <text
                            x={prov.cx}
                            y={prov.cy + 3.1 * inv}
                            textAnchor="middle"
                            className="w14-map__cluster-num"
                            style={{ fontSize: `${8.6 * inv}px` }}
                            fill="#101114"
                          >
                            {provEventCount}
                          </text>
                        </>
                      )}
                      {showLabel && (
                        <text
                          x={prov.cx}
                          y={prov.cy + (provEventCount > 0 ? 15.5 * inv : 3.2 * inv)}
                          textAnchor="middle"
                          className={`w12-map__label w14-map__prov-label ${isActiveProv ? 'is-selected' : ''}`}
                          style={{
                            fontSize: `${provFont}px`,
                            strokeWidth: `${2.8 * inv}px`,
                          }}
                        >
                          {labelText}
                        </text>
                      )}
                    </g>
                  );
                })
              : PERU_REGIONS_GEO.map((region) => {
                  const count = countsByUnit[region.unit] ?? 0;
                  const isSelected = selectedUnit === region.unit;
                  const isHighlighted = hoveredId === region.id || highlightedUnit === region.unit;
                  const showLabel = isSelected || isHighlighted || NATIONAL_DEPT_LABELS.has(region.id) || vb.w <= 280;
                  const showClusterPill = !compact && (count >= 16 || isSelected || isHighlighted);
                  const pillW = 24 * natScale;
                  const pillH = 15 * natScale;
                  const offset = LABEL_OFFSET[region.id] ?? {
                    dx: region.cx > 390 ? -10 : 10,
                    dy: 3.5,
                    anchor: region.cx > 390 ? 'end' : 'start',
                  };

                  return (
                    <g key={`node-${region.id}`}>
                      {showClusterPill ? (
                        <>
                          <rect
                            x={region.cx - pillW / 2}
                            y={region.cy - pillH / 2}
                            width={pillW}
                            height={pillH}
                            rx={pillH / 2}
                            fill={isSelected || isHighlighted ? '#D8F36A' : '#FF5538'}
                            stroke="#101114"
                            strokeWidth={1 * natScale}
                          />
                          <text
                            x={region.cx}
                            y={region.cy + 2.8 * natScale}
                            textAnchor="middle"
                            className="w14-map__cluster-num"
                            style={{ fontSize: `${8.5 * natScale}px` }}
                            fill="#101114"
                          >
                            {count}
                          </text>
                        </>
                      ) : (
                        <circle
                          cx={region.cx}
                          cy={region.cy}
                          r={(isSelected ? 4.8 : 2.8) * natScale}
                          fill={isSelected ? '#D8F36A' : '#FF5538'}
                          stroke="#101114"
                          strokeWidth={1 * natScale}
                        />
                      )}
                      {showLabel && (
                        <text
                          x={region.cx + (showClusterPill ? (offset.anchor === 'end' ? -15 * natScale : 15 * natScale) : offset.dx * natScale)}
                          y={region.cy + offset.dy * natScale}
                          textAnchor={offset.anchor ?? 'start'}
                          className={`w12-map__label ${isSelected || isHighlighted ? 'is-selected' : ''}`}
                          style={{
                            fontSize: `${(isSelected || isHighlighted ? 11 : 9.6) * natScale}px`,
                            strokeWidth: `${2.8 * natScale}px`,
                          }}
                        >
                          {departmentMapLabel(region)}
                        </text>
                      )}
                    </g>
                  );
                })}
          </g>
        </svg>
      </div>

      {/* HUD territorial claro diferenciando Departamento vs Provincia vs Ciudad */}
      <div className="w12-map__hud" role="status" aria-live="polite">
        {hoveredProv ? (
          <>
            <div className="w12-map__hud-top">
              <span className="w12-map__hud-dot" />
              <strong>Provincia de {hoveredProv.name}</strong>
              <span className="w12-map__hud-ubigeo">UBIGEO {hoveredProv.ubigeoProv}</span>
            </div>
            <p className="w12-map__hud-meta">
              {hoveredProv.unit} · {hoveredProv.cities.length ? `Ciudades activas: ${hoveredProv.cities.join(', ')}` : 'Sin eventos DEMO en esta provincia'}
            </p>
          </>
        ) : inspected ? (
          <>
            <div className="w12-map__hud-top">
              <span className="w12-map__hud-dot" style={{ background: inspected.regionalTone }} />
              <strong>{inspected.unit}</strong>
              <span className="w12-map__hud-ubigeo">{inspected.ubigeoLabel}</span>
            </div>
            <p className="w12-map__hud-meta">
              {inspected.macro} · {inspected.provinces.length} {inspected.provinces.length === 1 ? 'provincia INEI' : 'provincias INEI'} · <b>{countsByUnit[inspected.unit] ?? 0} eventos DEMO</b>
            </p>
          </>
        ) : (
          <>
            <div className="w12-map__hud-top">
              <span className="w12-map__hud-dot" />
              <strong>Perú · 24 departamentos y Callao (26 unidades internas)</strong>
            </div>
            <p className="w12-map__hud-meta">
              Selecciona un departamento para explorar sus provincias, ciudades y recintos DEMO.
            </p>
          </>
        )}
      </div>

      <div className="w12-map__foot">
        <span className="w12-map__prov">
          <Icon name="pin" size={14} />
          <span>
            Límites INEI ({PERU_GEO_PROVENANCE.source} · <code>{PERU_GEO_PROVENANCE.commit.slice(0, 7)}</code>). División oficial: 24 dptos. + Callao (26 unidades internas AFORO).
          </span>
        </span>
        <span className="w12-map__gmaps-badge">Google Maps Platform (recintos exactos): pendiente</span>
      </div>
    </div>
  );
}
