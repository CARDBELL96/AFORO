import { createHash } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import { BusinessError } from '../../../shared';
import { geminiProvider, AIError } from './intelligence';
import {
  DISCOVER_LIMITS,
  parseDiscoverRequest,
} from '../application/discover-contracts';
import { DiscoverQuota } from '../application/discover-quota';
import { RedisDistributedQuota } from './redis';
import {
  discoverEvents,
  type EditorialOverlay,
  type PublishedCatalogItem,
} from '../application/discover';

let sharedDiscoverQuota: DiscoverQuota | undefined;
let sharedRedisQuota: RedisDistributedQuota | undefined;
function getDiscoverQuota(env: NodeJS.ProcessEnv = process.env): DiscoverQuota {
  if (!sharedDiscoverQuota) {
    const redisUrl = env.REDIS_URL?.trim();
    sharedRedisQuota = redisUrl ? new RedisDistributedQuota(redisUrl) : undefined;
    sharedDiscoverQuota = new DiscoverQuota({ distributed: sharedRedisQuota });
  }
  return sharedDiscoverQuota;
}

export function closeDiscoverQuota() {
  sharedRedisQuota?.close();
  sharedRedisQuota = undefined;
  sharedDiscoverQuota = undefined;
}

export function clientFingerprint(req: IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp =
    typeof forwarded === 'string' && forwarded.trim()
      ? forwarded.split(',')[0].trim()
      : req.socket?.remoteAddress ?? 'unknown';
  return createHash('sha256').update('discover-ip:' + rawIp).digest('hex').slice(0, 16);
}

export function discoverStatusPayload(env: NodeJS.ProcessEnv = process.env) {
  const model = env.AI_MODEL?.trim();
  const key = env.GEMINI_API_KEY?.trim();
  const generative = Boolean(model && key);
  return {
    version: 1 as const,
    mode: generative ? ('generative' as const) : ('fallback' as const),
    limits: {
      maxQueryLength: DISCOVER_LIMITS.maxQueryLength,
      maxHistoryTurns: DISCOVER_LIMITS.maxHistoryTurns,
    },
  };
}

export async function handleDiscoverQuery(
  req: IncomingMessage,
  rawBody: unknown,
  published: () => Promise<PublishedCatalogItem[]>,
  overlays: ReadonlyMap<string, EditorialOverlay>,
  signal: AbortSignal,
  env: NodeJS.ProcessEnv = process.env,
) {
  const started = performance.now();
  const parsed = parseDiscoverRequest(rawBody);
  if (!parsed) {
    throw new BusinessError(400, 'INVALID_INPUT', 'Revisa tu consulta para AFORO Discover.');
  }

  const model = env.AI_MODEL?.trim();
  const key = env.GEMINI_API_KEY?.trim();
  const provider = model && key ? geminiProvider(model, key) : undefined;
  const ipHash = clientFingerprint(req);

  // Nunca usar caché compartida cuando el usuario activa preferencias personalizadas o historial multi-turno
  const isPersonalized = Boolean(parsed.preferences?.useSavedPreferences || (parsed.history && parsed.history.length > 0));
  const cacheKey = isPersonalized
    ? undefined
    : createHash('sha256')
        .update(JSON.stringify({ q: parsed.query.toLowerCase(), f: parsed.filters ?? null, m: provider ? 'g' : 'f' }))
        .digest('hex');

  const estimatedBaseTokens = Math.ceil(parsed.query.length / 4) + (provider ? 950 : 0);
  let outcomeStatus = 200;
  let outcomeCode = 'ok';
  let outcomeMode = provider ? 'generative' : 'fallback';
  let approxTokens = estimatedBaseTokens;

  try {
    const { value, cached } = await getDiscoverQuota(env).run(ipHash, cacheKey, estimatedBaseTokens, async () => {
      const catalog = await published();
      const result = await discoverEvents(parsed, catalog, overlays, provider, signal);
      approxTokens = result.estimatedTokens;
      outcomeMode = result.response.mode;
      if (result.providerErrorCode) outcomeCode = result.providerErrorCode;
      return result.response;
    });
    return { ...value, cached };
  } catch (error) {
    if (error instanceof AIError) {
      outcomeStatus = error.status;
      outcomeCode = error.code;
      throw new BusinessError(error.status, error.code, 'La consulta de AFORO Discover fue interrumpida.');
    }
    if (error instanceof BusinessError) {
      outcomeStatus = error.status;
      outcomeCode = error.code;
    } else {
      outcomeStatus = 500;
      outcomeCode = 'internal_error';
    }
    throw error;
  } finally {
    if (env.NODE_ENV === 'production') {
      console.info(
        JSON.stringify({
          event: 'discover_ai',
          status: outcomeStatus,
          code: outcomeCode,
          mode: outcomeMode,
          personalized: isPersonalized,
          approxTokens,
          durationMs: Math.round(performance.now() - started),
        }),
      );
    }
  }
}
