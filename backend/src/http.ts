import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createHash, randomUUID, randomBytes } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants as zlibConstants, gzip } from 'node:zlib';
import { BusinessError,missing } from './shared';
import type { Core } from './core';
import { identifierPattern, jsonBodyMaxBytes, operatorKeyMaxLength, routeKey, routes, ticketTokenPattern, uuidPattern } from './http-contract';
import { accountRoute, sessionToken } from './modules/identity/infrastructure/http';
import type { Role } from './modules/identity/application/facade';
import { studioRoute } from './modules/catalog/infrastructure/studio-http';
import { discoverStatusPayload, handleDiscoverQuery } from './modules/catalog/infrastructure/discover-http';
import { DISCOVER_LIMITS } from './modules/catalog/application/discover-contracts';
import { buildEventSocialMeta, findPublishedEventBySlug, loadEditorialOverlays, SOCIAL_SLUG_PATTERN } from './modules/catalog/application/social-meta';
import { renderEventOgImage } from './modules/catalog/infrastructure/og-image';
import { validMercadoPagoSignature } from './modules/payments/infrastructure/mercado-pago-order';

const swaggerRoot=require('swagger-ui-dist').getAbsoluteFSPath() as string;
const invalid=()=>new BusinessError(400,'INVALID_INPUT','Revisa los campos de la solicitud.');
function value(input:unknown,pattern:RegExp):string {
  if (typeof input!=='string' || !pattern.test(input)) throw invalid();
  return input;
}
async function body(req:IncomingMessage, maxBytes=jsonBodyMaxBytes):Promise<Record<string,unknown>> {
  if (req.headers['content-type']?.split(';',1)[0].trim().toLowerCase()!=='application/json')
    throw new BusinessError(415,'UNSUPPORTED_MEDIA_TYPE','Envía application/json.');
  const chunks:Buffer[]=[];
  let bytes=0;
  for await(const chunk of req) {
    bytes+=chunk.length;
    if (bytes>maxBytes) throw new BusinessError(413,'BODY_TOO_LARGE','Solicitud demasiado grande.');
    chunks.push(chunk);
  }
  try {
    const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (data && typeof data==='object' && !Array.isArray(data)) return data;
  } catch { /* JSON inválido */ }
  throw invalid();
}
const swaggerFavicon="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%23101114'/%3E%3Crect x='14' y='24' width='5' height='16' rx='2.5' fill='%23FF5538'/%3E%3Crect x='22' y='17' width='5' height='30' rx='2.5' fill='%23FF5538'/%3E%3Crect x='30' y='12' width='5' height='40' rx='2.5' fill='%23FF5538'/%3E%3Crect x='38' y='19' width='5' height='26' rx='2.5' fill='%23FF5538'/%3E%3Crect x='46' y='26' width='5' height='12' rx='2.5' fill='%23FF5538'/%3E%3C/svg%3E";
const swaggerPage=(nonce:string)=>`<!doctype html><html lang="es"><meta charset="utf-8"><title>AFORO API Core</title>
<link rel="icon" href="${swaggerFavicon}" type="image/svg+xml">
<link rel="stylesheet" href="/docs/swagger-ui.css"><div id="swagger-ui"></div>
<script src="/docs/swagger-ui-bundle.js"></script><script nonce="${nonce}">SwaggerUIBundle({url:'${routes.getOpenApi.path}',dom_id:'#swagger-ui',validatorUrl:null});</script></html>`;
const compressBr = promisify(brotliCompress);
const compressGzip = promisify(gzip);
const MAX_PUBLIC_FILTER_LENGTH = 120;
const COMPRESSED_CACHE_MAX = 16;
const compressedCache = new Map<string, { br?: Buffer; gzip?: Buffer }>();

function matchesIfNoneMatch(header: string | undefined, etag: string): boolean {
  if (!header) return false;
  const trimmed = header.trim();
  if (trimmed === '*') return true;
  const norm = (tag: string) => tag.trim().replace(/^W\//i, '');
  const target = norm(etag);
  return trimmed.split(',').some(part => norm(part) === target);
}

async function getCompressed(etag: string, raw: Buffer, encoding: 'br' | 'gzip'): Promise<Buffer> {
  let entry = compressedCache.get(etag);
  if (entry?.[encoding]) return entry[encoding]!;
  const buf = encoding === 'br'
    ? await compressBr(raw, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 4 } })
    : await compressGzip(raw, { level: 6 });
  if (!entry) {
    if (compressedCache.size >= COMPRESSED_CACHE_MAX) {
      const oldest = compressedCache.keys().next().value;
      if (oldest !== undefined) compressedCache.delete(oldest);
    }
    entry = {};
    compressedCache.set(etag, entry);
  }
  entry[encoding] = buf;
  return buf;
}

function send(res:ServerResponse,status:number,data:unknown) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}
async function sendPublic(req:IncomingMessage,res:ServerResponse,status:number,data:unknown,maxAgeSec=15,extraHeaders:Record<string,string>={}) {
  const raw=Buffer.from(JSON.stringify(data),'utf8');
  const etag='W/"'+createHash('sha256').update(raw).digest('base64url').slice(0,16)+'"';
  const prevVary=String(res.getHeader('Vary')??'');
  const vary=prevVary ? (prevVary.includes('Accept-Encoding')?prevVary:prevVary+', Accept-Encoding') : 'Accept-Encoding';
  const cacheControl=`public, max-age=${maxAgeSec}, stale-while-revalidate=${maxAgeSec*2}`;
  const exposeHeaders:Record<string,string> = res.getHeader('Access-Control-Allow-Origin')
    ? { 'Access-Control-Expose-Headers': ['X-Request-Id', 'ETag', ...Object.keys(extraHeaders)].join(', ') }
    : {};
  if (matchesIfNoneMatch(typeof req.headers['if-none-match']==='string'?req.headers['if-none-match']:undefined,etag)) {
    res.writeHead(304,{'ETag':etag,'Cache-Control':cacheControl,'Vary':vary,...extraHeaders,...exposeHeaders});
    return res.end();
  }
  const accept=String(req.headers['accept-encoding']??'').toLowerCase();
  const headers:Record<string,string|number>={'Content-Type':'application/json; charset=utf-8','Cache-Control':cacheControl,'ETag':etag,'Vary':vary,...extraHeaders,...exposeHeaders};
  let payload:Buffer=raw;
  if (raw.length>1024) {
    if (/\bbr\b/.test(accept)) {
      payload=await getCompressed(etag,raw,'br');
      headers['Content-Encoding']='br';
    } else if (/\bgzip\b/.test(accept)) {
      payload=await getCompressed(etag,raw,'gzip');
      headers['Content-Encoding']='gzip';
    }
  }
  headers['Content-Length']=payload.length;
  res.writeHead(status,headers);
  return res.end(payload);
}
interface HttpPolicy {
  origins?: ReadonlySet<string>;
  production?: boolean;
  ready?: () => Promise<void>;
  demoAuth?: boolean;
  allowUnverifiedBuyers?: boolean;
}
type HttpCore = Pick<Core, 'catalog' | 'identity' | 'accounts' | 'reservations' | 'approve' | 'wallet' | 'access'>
  & Partial<Pick<Core, 'organizations' | 'studio' | 'gates' | 'published' | 'publishedMetrics' | 'studioMetrics' | 'studioOperations' | 'mercadoPago'>>;
export function httpServer(core:HttpCore, spec:unknown, policy:HttpPolicy={}) {
  const authorize=async (req:IncomingMessage,role:Role) => {
    const token=sessionToken(req);
    if (token && core.accounts) {
      const profile=await core.accounts.current(token);
      if (profile.mustChangePassword)
        throw new BusinessError(403,'PASSWORD_CHANGE_REQUIRED','Debes cambiar tu contraseña temporal antes de continuar.');
      if (profile.role!==role) throw new BusinessError(403,'FORBIDDEN','Permiso insuficiente.');
      if (!profile.verified && !(role==='FAN' && policy.allowUnverifiedBuyers===true))
        throw new BusinessError(403,'EMAIL_NOT_VERIFIED','Verifica tu correo para continuar.');
      return profile.id;
    }
    if (policy.demoAuth===true) return core.identity.authorize(req.headers.authorization,role);
    throw new BusinessError(401,'UNAUTHORIZED','Inicia sesión para continuar.');
  };
  return createServer({headersTimeout:15_000,requestTimeout:45_000},async (req,res)=>{
    const requestId=randomUUID();
    const started=performance.now();
    res.setHeader('X-Request-Id',requestId);
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
    res.setHeader('X-Robots-Tag','noindex, nofollow');
    res.setHeader('Content-Security-Policy',"default-src 'none'; frame-ancestors 'none'; base-uri 'none'");
    if(policy.production)res.once('finish',()=>{
      console.info(JSON.stringify({event:'http_request',requestId,status:res.statusCode,durationMs:Math.round(performance.now()-started)}));
    });
    try {
      if (policy.production && req.headers['x-forwarded-proto']==='https')
        res.setHeader('Strict-Transport-Security','max-age=31536000');
      const origin=req.headers.origin;
      if (policy.production && req.method==='POST' && sessionToken(req) && !origin)
        throw new BusinessError(403,'ORIGIN_REQUIRED','La sesión requiere un origen autorizado.');
      if (policy.production || policy.origins?.size) {
        res.setHeader('Vary','Origin');
        if (origin && !policy.origins?.has(origin))
          throw new BusinessError(403,'ORIGIN_NOT_ALLOWED','Origen no autorizado.');
      }
      if (origin && policy.origins?.has(origin)) {
        res.setHeader('Access-Control-Allow-Origin',origin);
        res.setHeader('Access-Control-Allow-Credentials','true');
        res.setHeader('Access-Control-Expose-Headers','X-Request-Id');
        if (req.method==='OPTIONS') {
          res.setHeader('Access-Control-Allow-Methods','GET, POST, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type, Idempotency-Key');
          res.setHeader('Access-Control-Max-Age','600');
          res.writeHead(204);
          return res.end();
        }
      }
      const path=req.url?.split('?')[0];
      const route=`${req.method} ${path}`;
      const account=await accountRoute(route,req,res,core.accounts,Boolean(policy.production),
        ()=>body(req,path==='/api/v1/identity/profile'?68_000:jsonBodyMaxBytes));
      if (account) return send(res,account.status,account.data);
      const workspaceSignal=new AbortController();
      res.once('close',()=>workspaceSignal.abort());
      const workspace=await studioRoute(req.method,path,sessionToken(req),core,
        ()=>body(req,path==='/api/v1/studio/media'?2_800_000:jsonBodyMaxBytes),workspaceSignal.signal);
      if (workspace) return send(res,workspace.status,workspace.data);
      if (route==='GET /api/v1/catalog/published' && core.published) {
        const all=await core.published();
        const params=new URL(req.url!,'http://localhost').searchParams;
        const q=params.get('q')?.trim().toLowerCase() ?? '';
        const city=params.get('city')?.trim().toLowerCase() ?? '';
        const genre=params.get('genre')?.trim().toLowerCase() ?? '';
        if (q.length>MAX_PUBLIC_FILTER_LENGTH || city.length>MAX_PUBLIC_FILTER_LENGTH || genre.length>MAX_PUBLIC_FILTER_LENGTH)
          throw invalid();
        const hasLimit=params.has('limit') || params.has('offset') || params.has('page');
        let items=all;
        if (q || city || genre) {
          items=all.filter(ev=>{
            if (city && String(ev.venue?.city ?? '').toLowerCase()!==city) return false;
            if (genre && String(ev.category ?? '').toLowerCase()!==genre) return false;
            if (q) {
              const hay=[ev.title,ev.artist,ev.venue?.city,ev.venue?.name].map(v=>String(v??'').toLowerCase()).join(' ');
              if (!hay.includes(q)) return false;
            }
            return true;
          });
        }
        const total=items.length;
        const extra:Record<string,string>={'X-Total-Count':String(total)};
        if (hasLimit) {
          const rawLimit=Number(params.get('limit') ?? 24);
          if (!Number.isInteger(rawLimit) || rawLimit<1 || rawLimit>200) throw invalid();
          const rawPage=params.has('page') ? Number(params.get('page')) : undefined;
          const rawOffset=params.has('offset') ? Number(params.get('offset')) : (rawPage!==undefined ? (rawPage-1)*rawLimit : 0);
          if (!Number.isInteger(rawOffset) || rawOffset<0 || (rawPage!==undefined && (!Number.isInteger(rawPage) || rawPage<1))) throw invalid();
          items=items.slice(rawOffset,rawOffset+rawLimit);
          extra['X-Limit']=String(rawLimit);
          extra['X-Offset']=String(rawOffset);
        }
        return await sendPublic(req,res,200,items,15,extra);
      }
      if (route==='GET /api/v1/catalog/discover/status') {
        return await sendPublic(req,res,200,discoverStatusPayload(),30);
      }
      if (route==='POST /api/v1/catalog/discover/query' && core.published) {
        const data=await body(req,DISCOVER_LIMITS.maxBodyBytes);
        const overlays=loadEditorialOverlays();
        const result=await handleDiscoverQuery(req,data,core.published,overlays,workspaceSignal.signal);
        res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store'});
        return res.end(JSON.stringify(result));
      }
      if (route==='GET /api/v1/catalog/meta' && core.published) {
        const slug=new URL(req.url!,'http://localhost').searchParams.get('slug')?.trim() ?? '';
        if (!SOCIAL_SLUG_PATTERN.test(slug)) throw invalid();
        const all=await core.published();
        const overlays=loadEditorialOverlays();
        const match=findPublishedEventBySlug(all,slug,overlays);
        if (!match) throw missing();
        const meta=buildEventSocialMeta(match.event,overlays,match.canonicalSlug);
        return await sendPublic(req,res,200,meta,30);
      }
      if (route==='GET /api/v1/catalog/og-image' && core.published) {
        const params=new URL(req.url!,'http://localhost').searchParams;
        const slug=params.get('slug')?.trim() ?? '';
        const requestedVersion=params.get('v')?.trim() ?? '';
        if (!SOCIAL_SLUG_PATTERN.test(slug)) throw invalid();
        const all=await core.published();
        const overlays=loadEditorialOverlays();
        const match=findPublishedEventBySlug(all,slug,overlays);
        if (!match) throw missing();
        const meta=buildEventSocialMeta(match.event,overlays,match.canonicalSlug);
        const etag=`W/"og-${meta.version}"`;
        const cacheControl=requestedVersion===meta.version
          ? 'public, max-age=31536000, immutable'
          : 'public, max-age=300, stale-while-revalidate=600';
        if (matchesIfNoneMatch(typeof req.headers['if-none-match']==='string'?req.headers['if-none-match']:undefined,etag)) {
          res.writeHead(304,{'ETag':etag,'Cache-Control':cacheControl});
          return res.end();
        }
        const image=await renderEventOgImage(meta,core.studio ? (id)=>core.studio!.media(id) : undefined);
        res.writeHead(200,{
          'Content-Type':'image/jpeg',
          'Content-Length':image.length,
          'ETag':etag,
          'Cache-Control':cacheControl,
          'Cross-Origin-Resource-Policy':'cross-origin',
        });
        return res.end(image);
      }
      if (route==='GET /api/v1/catalog/media' && core.studio) {
        const id=new URL(req.url!,'http://localhost').searchParams.get('id');
        const image=await core.studio.media(value(id,uuidPattern));
        res.writeHead(200,{'Content-Type':image.type,'Content-Length':image.content.length,'Cache-Control':'public, max-age=300'});
        return res.end(image.content);
      }
      switch (route) {
        case routeKey('getHealth'): {
          try { await policy.ready?.(); }
          catch { return send(res,503,{error:{code:'DATABASE_NOT_READY',message:'Base de datos no disponible.'}}); }
          return send(res,200,{service:'aforo-api-core',mode:'academic-demo'});
        }
        case routeKey('getCacheMetrics'): return send(res,200,{...core.catalog.metrics(),...(core.publishedMetrics?{published:core.publishedMetrics()}:{})});
        case routeKey('getOpenApi'): return await sendPublic(req,res,200,spec,60);
        case routeKey('showSwagger'): {
          const nonce=randomBytes(18).toString('base64');
          res.setHeader('Content-Security-Policy',`default-src 'none'; script-src 'self' 'nonce-${nonce}'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'`);
          res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
          return res.end(swaggerPage(nonce));
        }
        case 'GET /docs/swagger-ui.css':
        case 'GET /docs/swagger-ui-bundle.js': {
          const file=path!.split('/').at(-1)!;
          res.writeHead(200,{'Content-Type':file.endsWith('.css')?'text/css':'application/javascript'});
          return createReadStream(join(swaggerRoot,file)).pipe(res);
        }
        case routeKey('listEvents'): return await sendPublic(req,res,200,await core.catalog.events(),15);
        case routeKey('createDemoSession'): {
          if (policy.demoAuth!==true) throw missing();
          const data=await body(req);
          if (data.role!=='FAN' && data.role!=='GATE_OPERATOR') throw invalid();
          if (data.operatorKey!==undefined && (typeof data.operatorKey!=='string' || data.operatorKey.length>operatorKeyMaxLength)) throw invalid();
          return send(res,200,core.identity.session(data.role,data.operatorKey as string|undefined));
        }
        case routeKey('quoteReservation'):
        case routeKey('holdReservationAlias'):
        case routeKey('holdReservation'): {
          const buyer=await authorize(req,'FAN');
          const data=await body(req);
          const expectedUnitCents=data.expectedUnitCents;
          if (typeof data.quantity!=='number' || (expectedUnitCents!==undefined &&
            (typeof expectedUnitCents!=='number' || !Number.isSafeInteger(expectedUnitCents) || expectedUnitCents<0))) throw invalid();
          const input={eventId:value(data.eventId,identifierPattern),sectorId:value(data.sectorId,identifierPattern),quantity:data.quantity,expectedUnitCents};
          if (route===routeKey('quoteReservation')) return send(res,200,await core.reservations.quote(buyer,input));
          const key=value(req.headers['idempotency-key'],identifierPattern);
          return send(res,200,await core.reservations.hold(buyer,key,input));
        }
        case routeKey('getMercadoPagoTest'):
          return send(res,200,{enabled:Boolean(core.mercadoPago)});
        case routeKey('startMercadoPagoTest'):
        case routeKey('checkMercadoPagoTest'): {
          if(!core.mercadoPago || !core.accounts)throw missing();
          const buyer=await authorize(req,'FAN');
          const token=sessionToken(req);
          if(!token)throw new BusinessError(401,'UNAUTHORIZED','Inicia sesión para continuar.');
          const data=await body(req);
          const id=value(data.reservationId,uuidPattern);
          await core.accounts.limit(route,buyer);
          const result=route===routeKey('startMercadoPagoTest')
            ? await core.mercadoPago.checkout.start(id,buyer,(await core.accounts.current(token)).email)
            : await core.mercadoPago.checkout.status(id,buyer);
          return send(res,200,result);
        }
        case routeKey('receiveMercadoPagoWebhook'): {
          if(!core.mercadoPago)throw missing();
          const params=new URL(req.url!,'http://localhost').searchParams;
          const ids=params.getAll('data.id');
          if(ids.length!==1 || !validMercadoPagoSignature(core.mercadoPago.secret,ids[0],
            req.headers['x-request-id'],req.headers['x-signature']))
            throw new BusinessError(403,'INVALID_WEBHOOK_SIGNATURE','No se pudo autenticar la notificación.');
          req.resume();
          return send(res,200,await core.mercadoPago.checkout.notify(ids[0]));
        }
        case routeKey('approveDemoPayment'): {
          const buyer=await authorize(req,'FAN');
          const key=value(req.headers['idempotency-key'],identifierPattern);
          const data=await body(req);
          if (data.method!=='card' && data.method!=='yape' && data.method!=='plin') throw invalid();
          return send(res,200,await core.approve(buyer,key,value(data.reservationId,uuidPattern),data.method));
        }
        case routeKey('listMyTickets'): {
          if (!core.accounts) throw missing();
          if (!sessionToken(req)) throw new BusinessError(401,'UNAUTHORIZED','Inicia sesión para continuar.');
          return send(res,200,await core.wallet(await authorize(req,'FAN')));
        }
        case routeKey('validateEntry'): {
          await authorize(req,'GATE_OPERATOR');
          const data=await body(req);
          return send(res,200,await core.access.scan(value(data.token,ticketTokenPattern),value(data.attemptId,uuidPattern)));
        }
        default: throw missing();
      }
    } catch(error) {
      if (error instanceof BusinessError) return send(res,error.status,{error:{code:error.code,message:error.message}});
      console.error(JSON.stringify({event:'http_error',requestId,status:500}));
      return send(res,500,{error:{code:'INTERNAL_ERROR',message:'No se pudo completar la operación.'}});
    }
  });
}
