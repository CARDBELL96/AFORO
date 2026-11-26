import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createReadStream } from 'node:fs';
import { join } from 'node:path';
import { BusinessError,missing } from './shared';
import type { Core } from './core';

const swaggerRoot=require('swagger-ui-dist').getAbsoluteFSPath() as string;
const invalid=()=>new BusinessError(400,'INVALID_INPUT','Revisa los campos de la solicitud.');
const uuid=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const identifier=/^[a-zA-Z0-9_-]{1,100}$/;
function value(input:unknown,pattern:RegExp):string {
  if (typeof input!=='string' || !pattern.test(input)) throw invalid();
  return input;
}
async function body(req:IncomingMessage):Promise<Record<string,unknown>> {
  if (!req.headers['content-type']?.toLowerCase().startsWith('application/json'))
    throw new BusinessError(415,'UNSUPPORTED_MEDIA_TYPE','Envía application/json.');
  const chunks:Buffer[]=[];
  let bytes=0;
  for await(const chunk of req) {
    bytes+=chunk.length;
    if (bytes>16384) throw new BusinessError(413,'BODY_TOO_LARGE','Solicitud demasiado grande.');
    chunks.push(chunk);
  }
  try {
    const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (data && typeof data==='object' && !Array.isArray(data)) return data;
  } catch { /* JSON inválido */ }
  throw invalid();
}
const swaggerPage=`<!doctype html><html lang="es"><meta charset="utf-8"><title>AFORO API Core</title>
<link rel="stylesheet" href="/docs/swagger-ui.css"><div id="swagger-ui"></div>
<script src="/docs/swagger-ui-bundle.js"></script><script>SwaggerUIBundle({url:'/openapi.json',dom_id:'#swagger-ui'});</script></html>`;
function send(res:ServerResponse,status:number,data:unknown) {
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(data));
}
interface HttpPolicy {
  origins?: ReadonlySet<string>;
  production?: boolean;
  ready?: () => Promise<void>;
}
export function httpServer(core:Core, spec:unknown, policy:HttpPolicy={}) {
  return createServer(async (req,res)=>{
    try {
      res.setHeader('X-Content-Type-Options','nosniff');
      if (policy.production && req.headers['x-forwarded-proto']==='https')
        res.setHeader('Strict-Transport-Security','max-age=31536000');
      const origin=req.headers.origin;
      if (policy.production || policy.origins?.size) {
        res.setHeader('Vary','Origin');
        if (origin && !policy.origins?.has(origin))
          throw new BusinessError(403,'ORIGIN_NOT_ALLOWED','Origen no autorizado.');
      }
      if (origin && policy.origins?.has(origin)) {
        res.setHeader('Access-Control-Allow-Origin',origin);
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
      switch (route) {
        case 'GET /health': {
          try { await policy.ready?.(); }
          catch { return send(res,503,{error:{code:'DATABASE_NOT_READY',message:'Base de datos no disponible.'}}); }
          return send(res,200,{service:'aforo-api-core',mode:'academic-demo'});
        }
        case 'GET /metrics/cache': return send(res,200,core.catalog.metrics());
        case 'GET /openapi.json': return send(res,200,spec);
        case 'GET /docs': res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(swaggerPage);
        case 'GET /docs/swagger-ui.css':
        case 'GET /docs/swagger-ui-bundle.js': {
          const file=path!.split('/').at(-1)!;
          res.writeHead(200,{'Content-Type':file.endsWith('.css')?'text/css':'application/javascript'});
          return createReadStream(join(swaggerRoot,file)).pipe(res);
        }
        case 'GET /api/v1/catalog/events': return send(res,200,await core.catalog.events());
        case 'POST /api/v1/identity/demo-session': {
          const data=await body(req);
          if (data.role!=='FAN' && data.role!=='GATE_OPERATOR') throw invalid();
          if (data.operatorKey!==undefined && (typeof data.operatorKey!=='string' || data.operatorKey.length>200)) throw invalid();
          return send(res,200,core.identity.session(data.role,data.operatorKey as string|undefined));
        }
        case 'POST /api/v1/reservations':
        case 'POST /api/v1/reservations/hold': {
          const buyer=core.identity.authorize(req.headers.authorization,'FAN');
          const key=value(req.headers['idempotency-key'],identifier);
          const data=await body(req);
          if (typeof data.quantity!=='number') throw invalid();
          return send(res,200,await core.reservations.hold(buyer,key,
            {eventId:value(data.eventId,identifier),sectorId:value(data.sectorId,identifier),quantity:data.quantity}));
        }
        case 'POST /api/v1/payments/demo': {
          const buyer=core.identity.authorize(req.headers.authorization,'FAN');
          const key=value(req.headers['idempotency-key'],identifier);
          const data=await body(req);
          if (data.method!=='card' && data.method!=='yape' && data.method!=='plin') throw invalid();
          return send(res,200,await core.approve(buyer,key,value(data.reservationId,uuid),data.method));
        }
        case 'POST /api/v1/access/validate-entry': {
          core.identity.authorize(req.headers.authorization,'GATE_OPERATOR');
          const data=await body(req);
          return send(res,200,await core.access.scan(value(data.token,/^[\w.-]{1,2000}$/),value(data.attemptId,uuid)));
        }
        default: throw missing();
      }
    } catch(error) {
      if (error instanceof BusinessError) return send(res,error.status,{error:{code:error.code,message:error.message}});
      console.error(policy.production?'Error interno atendiendo '+req.method:error instanceof Error ? error.message : 'Error desconocido');
      return send(res,500,{error:{code:'INTERNAL_ERROR',message:'No se pudo completar la operación.'}});
    }
  });
}
