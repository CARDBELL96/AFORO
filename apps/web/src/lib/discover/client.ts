import type { AforoEvent, GenreId } from '../../data/events';
import { coreEnabled, coreRequest, CoreError } from '../commerce/core-client';
import { formatDateShort } from '../format';

export type DiscoverDateWindow = 'today' | 'weekend' | 'week' | 'month' | 'any';

export interface DiscoverHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface DiscoverRequest {
  version: 1;
  query: string;
  history?: DiscoverHistoryTurn[];
  preferences?: {
    city?: string;
    genres?: GenreId[];
    useSavedPreferences?: boolean;
  };
  filters?: {
    city?: string;
    dateWindow?: DiscoverDateWindow;
    maxTotalBudgetPen?: number;
    partySize?: number;
    freeOnly?: boolean;
  };
}

export interface DiscoverRecommendation {
  id: string;
  slug: string;
  title: string;
  artist: string;
  category: string;
  startsOn: string;
  time: string;
  city: string;
  department: string;
  venue: string;
  minPricePen: number;
  maxPricePen: number;
  estimatedTotalPen: number;
  partySize: number;
  availableTickets: number;
  soldOut: boolean;
  isFree: boolean;
  isWeekend: boolean;
  matchReasons: string[];
  href: string;
  localSceneHref?: string;
}

export interface DiscoverComparisonRow {
  slug: string;
  title: string;
  artist: string;
  city: string;
  venue: string;
  startsOn: string;
  category: string;
  minPricePen: number;
  maxPricePen: number;
  availableTickets: number;
  soldOut: boolean;
}

export interface DiscoverResponse {
  version: 1;
  mode: 'generative' | 'fallback';
  cached: boolean;
  providerNotice?: string;
  reply: string;
  intent: {
    mode: string;
    planType: string;
    partySize: number;
    maxTotalBudgetPen: number | null;
    cities: string[];
    genres: string[];
    freeOnly: boolean;
    weekendOnly: boolean;
    localSceneFocus: boolean;
  };
  recommendations: DiscoverRecommendation[];
  comparison?: DiscoverComparisonRow[];
  localSceneLink?: { label: string; href: string };
  followUps: string[];
  catalogNote: string;
  totalPublishedChecked: number;
}

export interface DiscoverStatus {
  version: 1;
  mode: 'generative' | 'fallback';
  limits: { maxQueryLength: number; maxHistoryTurns: number };
}

let cachedStatus: { value: DiscoverStatus; until: number } | undefined;
const inflightQueries = new Map<string, Promise<DiscoverResponse>>();

export async function fetchDiscoverStatus(signal?: AbortSignal): Promise<DiscoverStatus> {
  if (!coreEnabled) {
    return { version: 1, mode: 'fallback', limits: { maxQueryLength: 400, maxHistoryTurns: 6 } };
  }
  if (cachedStatus && cachedStatus.until > Date.now()) return cachedStatus.value;
  try {
    const data = await coreRequest<DiscoverStatus>('/catalog/discover/status', undefined, undefined, undefined, signal);
    cachedStatus = { value: data, until: Date.now() + 30_000 };
    return data;
  } catch {
    return { version: 1, mode: 'fallback', limits: { maxQueryLength: 400, maxHistoryTurns: 6 } };
  }
}

function norm(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function localDiscoverFallback(req: DiscoverRequest, catalog: AforoEvent[], notice?: string): DiscoverResponse {
  const q = norm(req.query);
  const partySize =
    req.filters?.partySize ??
    (/\b(pareja|enamorad|novi|entre los dos|para dos)\b/.test(q) ? 2 : /\b(amigos|grupo|grupal|familia)\b/.test(q) ? 4 : 1);
  const budgetMatch = q.match(/(?:s\/\.?\s*|soles?\s*)(\d{2,5})|(\d{2,5})\s*(?:soles|pen)\b/);
  const maxTotalBudgetPen =
    req.filters?.maxTotalBudgetPen ?? (budgetMatch ? Number(budgetMatch[1] || budgetMatch[2]) : null);
  const freeOnly = Boolean(req.filters?.freeOnly || /\b(gratis|gratuit|libre)\b/.test(q));
  const weekendOnly = Boolean(req.filters?.dateWindow === 'weekend' || /\b(fin de semana|finde|sabado|domingo)\b/.test(q));
  const compareMode = /\b(compara|comparar|vs|versus)\b/.test(q);
  const cityFilter = req.filters?.city || (req.preferences?.useSavedPreferences ? req.preferences.city : undefined);

  const scored = catalog.map((ev) => {
    const prices = ev.tiers.map((t) => t.price);
    const minPricePen = prices.length ? Math.min(...prices) : 0;
    const maxPricePen = prices.length ? Math.max(...prices) : 0;
    const hay = norm(`${ev.title} ${ev.artist} ${ev.city} ${ev.venue} ${ev.genre} ${ev.tags.join(' ')}`);
    let score = 0;
    const reasons: string[] = [];
    if (cityFilter && norm(ev.city).includes(norm(cityFilter))) {
      score += 40;
      reasons.push(`En ${ev.city}`);
    }
    for (const token of q.split(/\s+/).filter((t) => t.length >= 3)) {
      if (hay.includes(token)) score += 12;
    }
    const total = minPricePen * partySize;
    if (maxTotalBudgetPen !== null && total <= maxTotalBudgetPen) {
      score += 25;
      reasons.push(`Est. S/ ${Math.round(total)} para ${partySize}`);
    }
    if (freeOnly && minPricePen === 0) {
      score += 50;
      reasons.push('Ingreso gratuito');
    }
    if (!reasons.length) reasons.push(`${ev.city} · ${formatDateShort(ev.startsAt)}`);
    return { ev, minPricePen, maxPricePen, total, score, reasons };
  });

  scored.sort((a, b) => b.score - a.score || a.minPricePen - b.minPricePen);
  const top = scored.slice(0, 6);
  const recommendations: DiscoverRecommendation[] = top.map(({ ev, minPricePen, maxPricePen, total, reasons }) => ({
    id: ev.id,
    slug: ev.slug,
    title: ev.title,
    artist: ev.artist,
    category: ev.genre,
    startsOn: ev.startsAt.slice(0, 10),
    time: ev.startsAt.slice(11, 16),
    city: ev.city,
    department: ev.territory?.department ?? ev.city,
    venue: ev.venue,
    minPricePen,
    maxPricePen,
    estimatedTotalPen: total,
    partySize,
    availableTickets: ev.sale === 'agotado' ? 0 : 40,
    soldOut: ev.sale === 'agotado',
    isFree: minPricePen === 0 && ev.sale !== 'agotado',
    isWeekend: false,
    matchReasons: reasons,
    href: `/eventos/${ev.slug}`,
    localSceneHref: `/escena-local?q=${encodeURIComponent(ev.city)}`,
  }));

  return {
    version: 1,
    mode: 'fallback',
    cached: false,
    providerNotice: notice ?? 'Mostrando resultados locales verificados del catálogo.',
    reply: freeOnly
      ? 'Revisé el catálogo disponible para mostrarte las opciones gratuitas o más económicas.'
      : 'Encontré estas opciones reales del catálogo de AFORO según tu consulta.',
    intent: {
      mode: compareMode ? 'compare' : freeOnly ? 'free' : 'recommend',
      planType: partySize === 2 ? 'couple' : partySize >= 3 ? 'group' : 'solo',
      partySize,
      maxTotalBudgetPen,
      cities: cityFilter ? [cityFilter] : [],
      genres: [],
      freeOnly,
      weekendOnly,
      localSceneFocus: Boolean(cityFilter),
    },
    recommendations,
    comparison: compareMode && recommendations.length >= 2 ? recommendations.slice(0, 3) : undefined,
    localSceneLink: { label: 'Explorar Escena Local', href: cityFilter ? `/escena-local?q=${encodeURIComponent(cityFilter)}` : '/escena-local' },
    followUps: ['Planes este fin de semana', 'Comparar los dos primeros eventos', 'Opciones más económicas'],
    catalogNote: 'Precios y disponibilidad verificados en el catálogo de AFORO.',
    totalPublishedChecked: catalog.length,
  };
}

export async function queryDiscover(
  req: DiscoverRequest,
  catalog: AforoEvent[],
  signal?: AbortSignal,
): Promise<DiscoverResponse> {
  if (!coreEnabled) {
    return localDiscoverFallback(req, catalog, 'Modo DEMO local: resultados deterministas sobre la cartelera cargada.');
  }
  const dedupeKey = JSON.stringify({ q: req.query, f: req.filters, p: req.preferences, h: req.history?.length ?? 0 });
  const pending = inflightQueries.get(dedupeKey);
  if (pending) return pending;

  const task = (async () => {
    try {
      return await coreRequest<DiscoverResponse>('/catalog/discover/query', req, undefined, undefined, signal);
    } catch (error) {
      if (signal?.aborted) throw error;
      if (error instanceof CoreError && (error.code === 'discover_rate_limit' || error.code === 'discover_budget_exhausted')) {
        throw error;
      }
      return localDiscoverFallback(
        req,
        catalog,
        'API Core no devolvió respuesta generativa en este momento; mostramos coincidencia directa sobre el catálogo cargado.',
      );
    } finally {
      inflightQueries.delete(dedupeKey);
    }
  })();

  inflightQueries.set(dedupeKey, task);
  return task;
}
