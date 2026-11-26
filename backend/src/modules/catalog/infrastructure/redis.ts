import { randomUUID } from 'node:crypto';
import { createClient } from 'redis';
import type { CatalogCachePort } from '../application/cache-aside';

const compareAndSet = `
local current=redis.call('GET',KEYS[1])
if (ARGV[1]=='absent' and not current) or (ARGV[1]=='present' and current==ARGV[2]) then
  redis.call('SET',KEYS[1],ARGV[3],'EX',ARGV[4])
  return 1
end
return 0`;

export class RedisCatalogCache implements CatalogCachePort {
  private client;
  private connecting?: Promise<unknown>;

  constructor(url: string, private key: string, private ttl: number) {
    this.client = createClient({ url, disableOfflineQueue: true, commandsQueueMaxLength: 256,
      socket: { connectTimeout: 500, reconnectStrategy: retries => Math.min(250 * (retries + 1), 2000) } });
    this.client.on('error', () => { /* El puerto reporta el fallo al lector o al comando de invalidación. */ });
  }

  connect() {
    if (this.client.isReady) return Promise.resolve();
    this.connecting ??= this.client.connect().finally(() => { this.connecting = undefined; });
    return this.connecting;
  }

  close() { if (this.client.isOpen) this.client.destroy(); }

  private async command<T>(run: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const signal = AbortSignal.timeout(125);
    if (!this.client.isReady) throw new Error('Redis no disponible');
    let timeout: (() => void) | undefined;
    try {
      return await Promise.race([new Promise<never>((_, reject) => {
        timeout = () => reject(new Error('Tiempo límite de Redis'));
        signal.addEventListener('abort', timeout, { once: true });
      }), run(signal)]);
    } finally { if (timeout) signal.removeEventListener('abort', timeout); }
  }

  read() {
    return this.command(signal => this.client.withAbortSignal(signal).get(this.key));
  }

  async putIfUnchanged(expected: string | null, value: string) {
    await this.command(signal => this.client.withAbortSignal(signal).eval(compareAndSet, {
      keys: [this.key], arguments: [expected === null ? 'absent' : 'present', expected ?? '', value, String(this.ttl)]
    }));
  }

  async invalidate() {
    // Marca única: una lectura iniciada antes de la escritura SQL no puede restaurar su proyección.
    await this.command(signal => this.client.withAbortSignal(signal)
      .set(this.key, 'invalidated:' + randomUUID(), { EX: this.ttl }));
  }
}

export function configuredCache() {
  if (!process.env.REDIS_URL) return undefined;
  const ttl = Number(process.env.REDIS_CATALOG_TTL_SECONDS ?? 30);
  if (!Number.isInteger(ttl) || ttl < 1 || ttl > 300) throw new Error('TTL de catálogo fuera de 1–300 s.');
  if (!process.env.DATABASE_URL) throw new Error('Configura DATABASE_URL.');
  const database = new URL(process.env.DATABASE_URL).pathname.slice(1);
  const namespace = process.env.REDIS_CATALOG_NAMESPACE ?? database;
  return new RedisCatalogCache(process.env.REDIS_URL, 'aforo:catalog:v1:' + namespace + ':events', ttl);
}

export async function invalidateConfiguredCatalog() {
  const cache = configuredCache();
  if (!cache) return false;
  try {
    await Promise.race([cache.connect(), new Promise<never>((_, reject) => {
      const timer = setTimeout(() => reject(new Error('Redis no disponible tras 1 s.')), 1000);
      timer.unref();
    })]);
    await cache.invalidate();
    return true;
  } finally { cache.close(); }
}
