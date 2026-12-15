import { isRecord, valid } from './intelligence-contracts';

export const DISCOVER_GENRES = [
  'rock-indie',
  'cumbia-chicha',
  'folclore',
  'urbana',
  'electronica',
  'festivales',
  'cultura',
  'fiestas',
  'metal-punk',
  'jazz-acustica',
] as const;

export type DiscoverGenre = (typeof DISCOVER_GENRES)[number];

export const DISCOVER_MODES = [
  'search',
  'recommend',
  'compare',
  'free',
  'weekend',
  'local_scene',
] as const;

export type DiscoverMode = (typeof DISCOVER_MODES)[number];

export const DISCOVER_PLAN_TYPES = ['solo', 'couple', 'group', 'any'] as const;
export type DiscoverPlanType = (typeof DISCOVER_PLAN_TYPES)[number];

export const DISCOVER_DATE_WINDOWS = ['today', 'weekend', 'week', 'month', 'any'] as const;
export type DiscoverDateWindow = (typeof DISCOVER_DATE_WINDOWS)[number];

export const DISCOVER_LIMITS = {
  maxQueryLength: 400,
  maxHistoryTurns: 6,
  maxTurnTextLength: 300,
  maxBodyBytes: 8192,
  maxResults: 6,
  timeoutMs: 18_000,
} as const;

export interface DiscoverHistoryTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface DiscoverPreferences {
  city?: string;
  genres?: DiscoverGenre[];
  useSavedPreferences?: boolean;
}

export interface DiscoverRequest {
  version: 1;
  query: string;
  history?: DiscoverHistoryTurn[];
  preferences?: DiscoverPreferences;
  filters?: {
    city?: string;
    dateWindow?: DiscoverDateWindow;
    maxTotalBudgetPen?: number;
    partySize?: number;
    freeOnly?: boolean;
  };
}

export interface DiscoverIntent {
  mode: DiscoverMode;
  queryTerms: string[];
  genres: DiscoverGenre[];
  cities: string[];
  planType: DiscoverPlanType;
  partySize: number;
  maxTotalBudgetPen: number | null;
  freeOnly: boolean;
  weekendOnly: boolean;
  dateWindow: DiscoverDateWindow;
  compareCandidates: string[];
  localSceneFocus: boolean;
  replyLead: string;
  followUps: string[];
}

export const discoverIntentSchema = {
  type: 'object' as const,
  properties: {
    mode: { type: 'string' as const, enum: DISCOVER_MODES },
    queryTerms: { type: 'array' as const, items: { type: 'string' as const, minLength: 1, maxLength: 60 }, minItems: 0, maxItems: 6 },
    genres: { type: 'array' as const, items: { type: 'string' as const, enum: DISCOVER_GENRES }, minItems: 0, maxItems: 4 },
    cities: { type: 'array' as const, items: { type: 'string' as const, minLength: 1, maxLength: 60 }, minItems: 0, maxItems: 4 },
    planType: { type: 'string' as const, enum: DISCOVER_PLAN_TYPES },
    partySize: { type: 'integer' as const, minimum: 1, maximum: 8 },
    maxTotalBudgetPen: { type: 'number' as const, minimum: 0, maximum: 50000 },
    freeOnly: { type: 'string' as const, enum: ['yes', 'no'] as const },
    weekendOnly: { type: 'string' as const, enum: ['yes', 'no'] as const },
    dateWindow: { type: 'string' as const, enum: DISCOVER_DATE_WINDOWS },
    compareCandidates: { type: 'array' as const, items: { type: 'string' as const, minLength: 1, maxLength: 80 }, minItems: 0, maxItems: 3 },
    localSceneFocus: { type: 'string' as const, enum: ['yes', 'no'] as const },
    replyLead: { type: 'string' as const, minLength: 4, maxLength: 260 },
    followUps: { type: 'array' as const, items: { type: 'string' as const, minLength: 3, maxLength: 80 }, minItems: 0, maxItems: 3 },
  },
  required: [
    'mode',
    'queryTerms',
    'genres',
    'cities',
    'planType',
    'partySize',
    'maxTotalBudgetPen',
    'freeOnly',
    'weekendOnly',
    'dateWindow',
    'compareCandidates',
    'localSceneFocus',
    'replyLead',
    'followUps',
  ],
  additionalProperties: false as const,
};

const PII_PATTERN =
  /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b|\b(?:\+?51[\s-]?)?9\d{2}[\s-]?\d{3}[\s-]?\d{3}\b|\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b|Bearer\s+[A-Za-z0-9._-]{12,}/gi;

function safeString(value: unknown, maxLength: number, minLength = 1): string | undefined {
  if (typeof value !== 'string') return undefined;
  if (/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) return undefined;
  const trimmed = value.trim();
  if (trimmed.length < minLength || trimmed.length > maxLength) return undefined;
  return trimmed;
}

export function scrubSensitiveText(text: string): string {
  return text.replace(PII_PATTERN, '[dato omitido]');
}

export function parseDiscoverRequest(raw: unknown): DiscoverRequest | undefined {
  if (!isRecord(raw) || raw.version !== 1) return undefined;
  const allowedTop = new Set(['version', 'query', 'history', 'preferences', 'filters']);
  if (Object.keys(raw).some((key) => !allowedTop.has(key))) return undefined;

  const query = safeString(raw.query, DISCOVER_LIMITS.maxQueryLength, 2);
  if (!query) return undefined;

  let history: DiscoverHistoryTurn[] | undefined;
  if (raw.history !== undefined) {
    if (!Array.isArray(raw.history) || raw.history.length > DISCOVER_LIMITS.maxHistoryTurns) return undefined;
    history = [];
    for (const item of raw.history) {
      if (!isRecord(item)) return undefined;
      if (item.role !== 'user' && item.role !== 'assistant') return undefined;
      const text = safeString(item.text, DISCOVER_LIMITS.maxTurnTextLength, 1);
      if (!text) return undefined;
      history.push({ role: item.role, text: scrubSensitiveText(text) });
    }
  }

  let preferences: DiscoverPreferences | undefined;
  if (raw.preferences !== undefined) {
    if (!isRecord(raw.preferences)) return undefined;
    const allowedPref = new Set(['city', 'genres', 'useSavedPreferences']);
    if (Object.keys(raw.preferences).some((key) => !allowedPref.has(key))) return undefined;
    const city = raw.preferences.city === undefined || raw.preferences.city === ''
      ? undefined
      : safeString(raw.preferences.city, 60, 2);
    if (raw.preferences.city !== undefined && raw.preferences.city !== '' && !city) return undefined;
    let genres: DiscoverGenre[] | undefined;
    if (raw.preferences.genres !== undefined) {
      if (!Array.isArray(raw.preferences.genres) || raw.preferences.genres.length > 6) return undefined;
      genres = [];
      for (const g of raw.preferences.genres) {
        if (typeof g !== 'string' || !(DISCOVER_GENRES as readonly string[]).includes(g)) return undefined;
        genres.push(g as DiscoverGenre);
      }
    }
    const useSavedPreferences = raw.preferences.useSavedPreferences === true;
    preferences = { city, genres, useSavedPreferences };
  }

  let filters: DiscoverRequest['filters'] | undefined;
  if (raw.filters !== undefined) {
    if (!isRecord(raw.filters)) return undefined;
    const allowedFilters = new Set(['city', 'dateWindow', 'maxTotalBudgetPen', 'partySize', 'freeOnly']);
    if (Object.keys(raw.filters).some((key) => !allowedFilters.has(key))) return undefined;
    const city = raw.filters.city === undefined || raw.filters.city === ''
      ? undefined
      : safeString(raw.filters.city, 60, 2);
    if (raw.filters.city !== undefined && raw.filters.city !== '' && !city) return undefined;
    const dateWindow = raw.filters.dateWindow;
    if (dateWindow !== undefined && (typeof dateWindow !== 'string' || !(DISCOVER_DATE_WINDOWS as readonly string[]).includes(dateWindow))) {
      return undefined;
    }
    const maxTotalBudgetPen = raw.filters.maxTotalBudgetPen;
    if (maxTotalBudgetPen !== undefined && (typeof maxTotalBudgetPen !== 'number' || !Number.isFinite(maxTotalBudgetPen) || maxTotalBudgetPen < 0 || maxTotalBudgetPen > 50000)) {
      return undefined;
    }
    const partySize = raw.filters.partySize;
    if (partySize !== undefined && (typeof partySize !== 'number' || !Number.isInteger(partySize) || partySize < 1 || partySize > 8)) {
      return undefined;
    }
    const freeOnly = raw.filters.freeOnly;
    if (freeOnly !== undefined && typeof freeOnly !== 'boolean') return undefined;
    filters = {
      city,
      dateWindow: dateWindow as DiscoverDateWindow | undefined,
      maxTotalBudgetPen,
      partySize,
      freeOnly,
    };
  }

  return {
    version: 1,
    query: scrubSensitiveText(query),
    history,
    preferences,
    filters,
  };
}

export function normalizeModelIntent(raw: unknown): DiscoverIntent | undefined {
  if (!valid(discoverIntentSchema, raw)) return undefined;
  const data = raw as Record<string, unknown>;
  const rawBudget = Number(data.maxTotalBudgetPen);
  return {
    mode: data.mode as DiscoverMode,
    queryTerms: (data.queryTerms as string[]).map((s) => s.trim()).filter(Boolean),
    genres: data.genres as DiscoverGenre[],
    cities: (data.cities as string[]).map((s) => s.trim()).filter(Boolean),
    planType: data.planType as DiscoverPlanType,
    partySize: data.partySize as number,
    maxTotalBudgetPen: rawBudget > 0 ? rawBudget : null,
    freeOnly: data.freeOnly === 'yes',
    weekendOnly: data.weekendOnly === 'yes',
    dateWindow: data.dateWindow as DiscoverDateWindow,
    compareCandidates: (data.compareCandidates as string[]).map((s) => s.trim()).filter(Boolean),
    localSceneFocus: data.localSceneFocus === 'yes',
    replyLead: String(data.replyLead).trim(),
    followUps: (data.followUps as string[]).map((s) => s.trim()).filter(Boolean),
  };
}
