export const coreEnabled=import.meta.env?.VITE_AFORO_CORE==='1';
export const identityEnabled=coreEnabled && import.meta.env?.VITE_AFORO_IDENTITY!=='0';
export const unverifiedBuyerMode=identityEnabled && import.meta.env?.VITE_AFORO_UNVERIFIED_BUYER_MODE==='1';
const configuredOrigin=String(import.meta.env?.VITE_AFORO_API_ORIGIN??'').trim();
export function apiOrigin() {
  if (!configuredOrigin) return '';
  try {
    const url=new URL(configuredOrigin);
    if (url.origin!==configuredOrigin || url.protocol!=='https:') throw new Error();
    return url.origin;
  } catch {throw new Error('Configura el origen HTTPS público de API Core, sin rutas ni barra final.');}
}

export class CoreError extends Error {
  constructor(public code:string,message:string) {super(message);}
}
export async function coreRequest<T>(path:string, data?:unknown, token?:string, key?:string, signal?:AbortSignal):Promise<T> {
  const headers=new Headers();
  if (token) headers.set('Authorization','Bearer '+token);
  if (key) headers.set('Idempotency-Key',key);
  if (data!==undefined) headers.set('Content-Type','application/json');
  const response=await fetch(apiOrigin()+'/api/v1'+path,{method:data===undefined?'GET':'POST',headers,credentials:'include',
    body:data===undefined?undefined:JSON.stringify(data),signal});
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw new Error('API Core no disponible. Comprueba la conexión al servidor.');
  const result=await response.json();
  if (!response.ok) throw new CoreError(result.error?.code??'API_ERROR',result.error?.message??'API Core no disponible.');
  return result;
}
