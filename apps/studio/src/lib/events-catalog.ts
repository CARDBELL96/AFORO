import type { EventData } from '../models';

export interface EventsCatalogFilters {
  status: string;
  query: string;
  month: string;
  category: string;
  city: string;
  venue: string;
  sort: 'fecha' | 'ingresos' | 'nombre' | 'ocupacion';
}

export const DEFAULT_EVENTS_FILTERS: EventsCatalogFilters = {
  status: 'Todos',
  query: '',
  month: '',
  category: '',
  city: '',
  venue: '',
  sort: 'fecha',
};

export function extractCity(event: EventData): string {
  const fromLoc = event.location?.city?.trim();
  if (fromLoc) return fromLoc;
  const parts = event.place.split(/[·,–-]/).map((p) => p.trim()).filter(Boolean);
  return parts[parts.length - 1] ?? '';
}

export function extractVenueName(event: EventData): string {
  const fromLoc = event.location?.name?.trim();
  if (fromLoc) return fromLoc;
  const parts = event.place.split(/[·,–-]/).map((p) => p.trim()).filter(Boolean);
  return parts[0] || event.venue || '';
}

export function extractCategory(event: EventData): string {
  return (event.category ?? '').trim();
}

export function eventOccupancyRatio(event: EventData): number {
  if (!event.capacity || event.capacity <= 0) return 0;
  return Math.min(1, Math.max(0, event.sold / event.capacity));
}

export function filterAndSortEvents(
  events: readonly EventData[],
  f: EventsCatalogFilters,
): EventData[] {
  const needle = f.query.trim().toLocaleLowerCase();
  const filtered = events.filter((e) => {
    if (f.status !== 'Todos' && e.status !== f.status) return false;
    if (f.month && !e.date.startsWith(f.month)) return false;
    if (f.category && extractCategory(e).toLocaleLowerCase() !== f.category.toLocaleLowerCase()) return false;
    if (f.city && extractCity(e).toLocaleLowerCase() !== f.city.toLocaleLowerCase()) return false;
    if (f.venue && extractVenueName(e).toLocaleLowerCase() !== f.venue.toLocaleLowerCase()) return false;
    if (needle) {
      const hay = `${e.name} ${e.place} ${extractCategory(e)} ${extractCity(e)} ${extractVenueName(e)}`.toLocaleLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });

  return filtered.sort((a, b) => {
    switch (f.sort) {
      case 'ingresos':
        return b.revenue - a.revenue || a.name.localeCompare(b.name, 'es');
      case 'nombre':
        return a.name.localeCompare(b.name, 'es');
      case 'ocupacion':
        return eventOccupancyRatio(b) - eventOccupancyRatio(a) || b.sold - a.sold;
      case 'fecha':
      default:
        return (a.date || '9999-12-31').localeCompare(b.date || '9999-12-31') || a.name.localeCompare(b.name, 'es');
    }
  });
}

export function paginateItems<T>(items: readonly T[], page: number, pageSize: number): {
  slice: T[];
  page: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
} {
  const safeSize = Math.max(1, pageSize);
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (safePage - 1) * safeSize;
  const endIndex = Math.min(totalItems, startIndex + safeSize);
  return {
    slice: items.slice(startIndex, endIndex),
    page: safePage,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
  };
}
