import { BusinessError } from '../../../shared';

interface ClientWindow {
  minuteCount: number;
  minuteUntil: number;
  hourCount: number;
  hourUntil: number;
  active: number;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

export interface DistributedQuotaPort {
  increment(key: string, ttlSeconds: number, amount?: number): Promise<number>;
}

export interface DiscoverQuotaOptions {
  perMinutePerIp?: number;
  perHourPerIp?: number;
  maxActivePerIp?: number;
  maxActiveGlobal?: number;
  dailyCallBudget?: number;
  dailyTokenBudget?: number;
  cacheTtlMs?: number;
  cacheMaxEntries?: number;
  clock?: () => number;
  distributed?: DistributedQuotaPort;
  namespace?: string;
}

export class DiscoverQuota {
  private readonly clients = new Map<string, ClientWindow>();
  private readonly cache = new Map<string, CacheEntry<unknown>>();
  private readonly inflight = new Map<string, Promise<unknown>>();
  private activeGlobal = 0;
  private dayUntil = 0;
  private dayCalls = 0;
  private dayTokens = 0;

  private readonly perMinutePerIp: number;
  private readonly perHourPerIp: number;
  private readonly maxActivePerIp: number;
  private readonly maxActiveGlobal: number;
  private readonly dailyCallBudget: number;
  private readonly dailyTokenBudget: number;
  private readonly cacheTtlMs: number;
  private readonly cacheMaxEntries: number;
  private readonly clock: () => number;
  private readonly distributed?: DistributedQuotaPort;
  private readonly namespace: string;

  constructor(options: DiscoverQuotaOptions = {}) {
    this.perMinutePerIp = options.perMinutePerIp ?? 8;
    this.perHourPerIp = options.perHourPerIp ?? 40;
    this.maxActivePerIp = options.maxActivePerIp ?? 2;
    this.maxActiveGlobal = options.maxActiveGlobal ?? 6;
    this.dailyCallBudget = options.dailyCallBudget ?? 1200;
    this.dailyTokenBudget = options.dailyTokenBudget ?? 600_000;
    this.cacheTtlMs = options.cacheTtlMs ?? 60_000;
    this.cacheMaxEntries = options.cacheMaxEntries ?? 120;
    this.clock = options.clock ?? Date.now;
    this.distributed = options.distributed;
    this.namespace = options.namespace ?? 'aforo:discover:v1';
  }

  private resetDailyIfNeeded(now: number) {
    if (this.dayUntil <= now) {
      this.dayUntil = now + 86_400_000;
      this.dayCalls = 0;
      this.dayTokens = 0;
    }
  }

  private prune(now: number) {
    for (const [key, entry] of this.clients) {
      if (entry.hourUntil <= now && entry.active === 0) this.clients.delete(key);
    }
    for (const [key, entry] of this.cache) {
      if (entry.expiresAt <= now) this.cache.delete(key);
    }
  }

  recordTokens(estimatedTokens: number) {
    const now = this.clock();
    this.resetDailyIfNeeded(now);
    if (Number.isFinite(estimatedTokens) && estimatedTokens > 0) {
      this.dayTokens += Math.round(estimatedTokens);
    }
  }

  snapshot() {
    const now = this.clock();
    this.resetDailyIfNeeded(now);
    return {
      activeGlobal: this.activeGlobal,
      dayCalls: this.dayCalls,
      dayTokens: this.dayTokens,
      dailyCallBudget: this.dailyCallBudget,
      dailyTokenBudget: this.dailyTokenBudget,
      cacheSize: this.cache.size,
    };
  }

  private writeCache<T>(cacheKey: string, value: T, now: number) {
    if (this.cache.size >= this.cacheMaxEntries) {
      const oldest = this.cache.keys().next().value;
      if (oldest !== undefined) this.cache.delete(oldest);
    }
    this.cache.set(cacheKey, { value, expiresAt: now + this.cacheTtlMs });
  }

  async run<T>(
    clientKey: string,
    cacheKey: string | undefined,
    estimatedTokens: number,
    execute: () => Promise<T>,
  ): Promise<{ value: T; cached: boolean }> {
    const now = this.clock();
    this.prune(now);
    this.resetDailyIfNeeded(now);

    if (cacheKey) {
      const cached = this.cache.get(cacheKey);
      if (cached && cached.expiresAt > now) {
        return { value: cached.value as T, cached: true };
      }
      const pending = this.inflight.get(cacheKey);
      if (pending) {
        return { value: (await pending) as T, cached: false };
      }
    }

    const client = this.clients.get(clientKey) ?? {
      minuteCount: 0,
      minuteUntil: now + 60_000,
      hourCount: 0,
      hourUntil: now + 3_600_000,
      active: 0,
    };
    if (client.minuteUntil <= now) {
      client.minuteUntil = now + 60_000;
      client.minuteCount = 0;
    }
    if (client.hourUntil <= now) {
      client.hourUntil = now + 3_600_000;
      client.hourCount = 0;
    }

    if (
      this.activeGlobal >= this.maxActiveGlobal ||
      client.active >= this.maxActivePerIp ||
      client.minuteCount >= this.perMinutePerIp ||
      client.hourCount >= this.perHourPerIp
    ) {
      throw new BusinessError(
        429,
        'discover_rate_limit',
        'Has alcanzado el límite temporal de AFORO Discover. Intenta nuevamente en unos segundos o usa la búsqueda de cartelera.',
      );
    }

    if (this.dayCalls >= this.dailyCallBudget || this.dayTokens + estimatedTokens > this.dailyTokenBudget) {
      throw new BusinessError(
        429,
        'discover_budget_exhausted',
        'AFORO Discover alcanzó su presupuesto diario de consultas generativas. Puedes seguir explorando toda la cartelera con la búsqueda clásica.',
      );
    }

    // Refuerzo distribuido opcional vía Redis auxiliar (ADR-003: degrada a memoria si Redis no responde)
    if (this.distributed) {
      const minuteBucket = Math.floor(now / 60_000);
      const hourBucket = Math.floor(now / 3_600_000);
      const dayBucket = Math.floor(now / 86_400_000);
      try {
        const [minTotal, hourTotal, dayTotal, dayTokensTotal] = await Promise.all([
          this.distributed.increment(`${this.namespace}:m:${minuteBucket}:${clientKey}`, 70, 1),
          this.distributed.increment(`${this.namespace}:h:${hourBucket}:${clientKey}`, 3660, 1),
          this.distributed.increment(`${this.namespace}:d:${dayBucket}:calls`, 86500, 1),
          this.distributed.increment(`${this.namespace}:d:${dayBucket}:tokens`, 86500, Math.max(1, Math.round(estimatedTokens))),
        ]);
        if (minTotal > this.perMinutePerIp || hourTotal > this.perHourPerIp) {
          throw new BusinessError(
            429,
            'discover_rate_limit',
            'Has alcanzado el límite temporal de AFORO Discover. Intenta nuevamente en unos segundos o usa la búsqueda de cartelera.',
          );
        }
        if (dayTotal > this.dailyCallBudget || dayTokensTotal > this.dailyTokenBudget) {
          throw new BusinessError(
            429,
            'discover_budget_exhausted',
            'AFORO Discover alcanzó su presupuesto diario de consultas generativas. Puedes seguir explorando toda la cartelera con la búsqueda clásica.',
          );
        }
      } catch (err) {
        if (err instanceof BusinessError) throw err;
        // Redis auxiliar no disponible: continúa con la cuota local del proceso
      }
    }

    this.clients.set(clientKey, client);
    this.activeGlobal++;
    client.active++;
    client.minuteCount++;
    client.hourCount++;
    this.dayCalls++;
    this.dayTokens += Math.max(0, Math.round(estimatedTokens));

    const runPromise = (async () => {
      try {
        const result = await execute();
        if (cacheKey) this.writeCache(cacheKey, result, this.clock());
        return result;
      } finally {
        client.active--;
        this.activeGlobal--;
        if (cacheKey) this.inflight.delete(cacheKey);
      }
    })();

    if (cacheKey) this.inflight.set(cacheKey, runPromise);
    return { value: await runPromise, cached: false };
  }
}
