import type { CatalogReader, PublicEvent } from './facade';

export interface CatalogCachePort {
  read(): Promise<string | null>;
  putIfUnchanged(expected: string | null, value: string): Promise<void>;
}

function parse(raw: string | null): PublicEvent[] | undefined {
  if (raw === null) return;
  try {
    const value: unknown = JSON.parse(raw);
    if (Array.isArray(value) && value.every(event => event && typeof event.id === 'string'
      && typeof event.slug === 'string' && typeof event.title === 'string'
      && Array.isArray(event.sectors) && event.sectors.every((sector: unknown) => {
        if (!sector || typeof sector !== 'object') return false;
        const item = sector as Record<string, unknown>;
        return typeof item.id === 'string' && typeof item.name === 'string'
          && typeof item.priceCents === 'number' && Number.isSafeInteger(item.priceCents) && item.priceCents >= 0;
      }))) return value as PublicEvent[];
  } catch { /* Un valor dañado se reemplaza desde la fuente. */ }
}

export class CachedCatalog implements CatalogReader {
  private loading?: Promise<PublicEvent[]>;
  private counters = { requests: 0, hits: 0, misses: 0, readFailures: 0, writeFailures: 0, sourceLoads: 0, coalesced: 0 };

  constructor(private source: CatalogReader, private cache?: CatalogCachePort) {}

  metrics() { return { enabled: Boolean(this.cache), ...this.counters }; }

  async events(): Promise<PublicEvent[]> {
    this.counters.requests++;
    if (!this.cache) return this.fromSource();
    let snapshot: string | null = null;
    let available = false;
    try {
      snapshot = await this.cache.read();
      available = true;
    } catch { this.counters.readFailures++; }
    const cached = parse(snapshot);
    if (cached) {
      this.counters.hits++;
      return cached;
    }
    this.counters.misses++;
    if (this.loading) {
      this.counters.coalesced++;
      return this.loading;
    }
    const load = this.fromSource().then(async events => {
      if (available) {
        try { await this.cache!.putIfUnchanged(snapshot, JSON.stringify(events)); }
        catch { this.counters.writeFailures++; }
      }
      return events;
    });
    this.loading = load;
    try { return await load; }
    finally { this.loading = undefined; }
  }

  private fromSource() {
    this.counters.sourceLoads++;
    return this.source.events();
  }
}

export class CachedProjection<T> {
  private loading?: Promise<T>;
  private counters = { requests: 0, hits: 0, misses: 0, readFailures: 0, writeFailures: 0, sourceLoads: 0, coalesced: 0 };

  constructor(
    private loadSource: () => Promise<T>,
    private isValid: (value: unknown) => value is T,
    private cache?: CatalogCachePort,
  ) {}

  metrics() { return { enabled: Boolean(this.cache), ...this.counters }; }

  async read(): Promise<T> {
    this.counters.requests++;
    if (!this.cache) return this.fromSource();
    let snapshot: string | null = null;
    let available = false;
    try {
      snapshot = await this.cache.read();
      available = true;
    } catch { this.counters.readFailures++; }
    if (snapshot !== null) {
      try {
        const parsed: unknown = JSON.parse(snapshot);
        if (this.isValid(parsed)) {
          this.counters.hits++;
          return parsed;
        }
      } catch { /* Valor dañado o marcador de invalidación: recarga desde PostgreSQL. */ }
    }
    this.counters.misses++;
    if (this.loading) {
      this.counters.coalesced++;
      return this.loading;
    }
    const load = this.fromSource().then(async value => {
      if (available) {
        try { await this.cache!.putIfUnchanged(snapshot, JSON.stringify(value)); }
        catch { this.counters.writeFailures++; }
      }
      return value;
    });
    this.loading = load;
    try { return await load; }
    finally { this.loading = undefined; }
  }

  private fromSource() {
    this.counters.sourceLoads++;
    return this.loadSource();
  }
}
