/**
 * Caché privada en memoria para Administrador Plus (Spec Kit 029).
 * - Aislada por identidad de sesión y permiso (`sessionKey`).
 * - Nunca persiste datos sensibles en localStorage/sessionStorage.
 * - Deduplica solicitudes concurrentes y admite cancelación vía AbortSignal.
 * - Se invalida explícitamente tras mutaciones y se limpia por completo al cerrar o cambiar sesión.
 */

export interface CachedEntry<T> {
  value: T;
  expiresAt: number;
  fetchedAt: number;
}

export class PrivateSessionCache<T> {
  private readonly entries = new Map<string, CachedEntry<T>>();
  private readonly inFlight = new Map<string, Promise<T>>();
  private readonly ttlMs: number;
  private epoch = 0;

  constructor(ttlMs = 30_000) {
    this.ttlMs = ttlMs;
  }

  get(sessionKey: string, now = Date.now()): T | undefined {
    const entry = this.entries.get(sessionKey);
    if (!entry) return undefined;
    if (now >= entry.expiresAt) {
      this.entries.delete(sessionKey);
      return undefined;
    }
    return entry.value;
  }

  set(sessionKey: string, value: T, now = Date.now()): void {
    this.entries.set(sessionKey, {
      value,
      fetchedAt: now,
      expiresAt: now + this.ttlMs,
    });
  }

  async read(
    sessionKey: string,
    loader: (signal: AbortSignal) => Promise<T>,
    options: { force?: boolean; signal?: AbortSignal } = {},
  ): Promise<{ data: T; fromCache: boolean }> {
    if (!options.force) {
      const cached = this.get(sessionKey);
      if (cached !== undefined) {
        return { data: cached, fromCache: true };
      }
    }

    const existing = this.inFlight.get(sessionKey);
    if (existing && !options.force) {
      const data = await awaitWithSignal(existing, options.signal);
      return { data, fromCache: false };
    }

    const controller = new AbortController();
    const onAbort = () => controller.abort(options.signal?.reason);
    if (options.signal) {
      if (options.signal.aborted) {
        controller.abort(options.signal.reason);
      } else {
        options.signal.addEventListener('abort', onAbort, { once: true });
      }
    }

    const requestEpoch = this.epoch;
    const request = loader(controller.signal)
      .then(result => {
        if (!controller.signal.aborted && this.epoch === requestEpoch) {
          this.set(sessionKey, result);
        }
        return result;
      })
      .finally(() => {
        if (this.inFlight.get(sessionKey) === request) {
          this.inFlight.delete(sessionKey);
        }
        options.signal?.removeEventListener('abort', onAbort);
      });

    this.inFlight.set(sessionKey, request);
    const data = await awaitWithSignal(request, options.signal);
    return { data, fromCache: false };
  }

  invalidate(sessionKey?: string): void {
    this.epoch += 1;
    if (sessionKey) {
      this.entries.delete(sessionKey);
      this.inFlight.delete(sessionKey);
    } else {
      this.clear();
    }
  }

  clear(): void {
    this.epoch += 1;
    this.entries.clear();
    this.inFlight.clear();
  }

  size(): number {
    return this.entries.size;
  }
}

function awaitWithSignal<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(new DOMException('Solicitud cancelada.', 'AbortError'));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Solicitud cancelada.', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(
      value => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      },
      err => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      },
    );
  });
}

export const adminOverviewCache = new PrivateSessionCache<unknown>(30_000);
