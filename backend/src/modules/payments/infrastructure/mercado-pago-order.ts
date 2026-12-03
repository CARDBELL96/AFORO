export interface ExpectedSandboxOrder {
  providerOrderId: string;
  externalReference: string;
  sellerId: string;
  totalCents: number;
}

function parseCents(amount: unknown): number | undefined {
  if (typeof amount !== 'string' || !/^\d{1,12}(\.\d{1,2})?$/.test(amount)) return;
  const [whole,decimal='']=amount.split('.');
  return Number(whole)*100+Number(decimal.padEnd(2,'0'));
}

/** Accepts only an authenticated Orders API response with the expected sandbox settlement. */
export function isMercadoPagoSandboxSettlement(
  response: Record<string, unknown>,
  expected: ExpectedSandboxOrder,
): boolean {
  return /^ORDTST[A-Z0-9]+$/.test(expected.providerOrderId)
    && Number.isSafeInteger(expected.totalCents)
    && expected.totalCents > 0
    && response.id === expected.providerOrderId
    && response.external_reference === expected.externalReference
    && String(response.user_id) === expected.sellerId
    && response.country_code === 'PER'
    && response.currency === 'PEN'
    && response.type === 'online'
    && response.status === 'processed'
    && response.status_detail === 'accredited'
    && parseCents(response.total_amount) === expected.totalCents
    && parseCents(response.total_paid_amount) === expected.totalCents;
}
import { createHmac, timingSafeEqual } from 'node:crypto';
import { BusinessError, conflict } from '../../../shared';
import type { SandboxAttempt, SandboxGateway } from '../application/mercado-pago-sandbox';

const orderPattern=/^ORDTST[A-Z0-9]{10,50}$/;

export interface MercadoPagoTestConfig { token:string;sellerId:string;webhookSecret:string;webOrigin:string }

export class MercadoPagoOrders implements SandboxGateway {
  constructor(private readonly config:MercadoPagoTestConfig,private readonly request:typeof fetch=fetch){}

  private async fetch(path:string,options:RequestInit={}) {
    try{
      const response=await this.request('https://api.mercadopago.com'+path,{
        ...options,redirect:'error',signal:AbortSignal.timeout(7000),
        headers:{Accept:'application/json',Authorization:'Bearer '+this.config.token,...options.headers},
      });
      if(!response.ok)throw new Error();
      const result:unknown=await response.json();
      if(!result||typeof result!=='object'||Array.isArray(result))throw new Error();
      return result as Record<string,unknown>;
    }catch{
      throw new BusinessError(502,'MERCADO_PAGO_UNAVAILABLE','Mercado Pago de prueba no respondió como se esperaba.');
    }
  }

  async requireTestSeller(){
    const seller=await this.fetch('/users/me');
    const testAccount=Array.isArray(seller.tags)&&seller.tags.includes('test_user');
    if(String(seller.id)!==this.config.sellerId || seller.site_id!=='MPE' ||
      (!testAccount && !this.config.token.startsWith('TEST-')))
      throw new BusinessError(503,'MERCADO_PAGO_TEST_SELLER_REQUIRED','Se requiere una credencial de prueba de un vendedor de Perú.');
  }

  async create(attempt:SandboxAttempt,email:string) {
    if(attempt.expiresAt.getTime()-Date.now()<330_000)
      throw conflict('RESERVATION_TOO_SHORT','Queda poco tiempo. Crea una reserva nueva para pagar con Mercado Pago.');
    const total=(attempt.totalCents/100).toFixed(2);
    const back=this.config.webOrigin+'/checkout?sandbox=mercado-pago';
    const data=await this.fetch('/v1/orders',{method:'POST',headers:{
      'Content-Type':'application/json','X-Idempotency-Key':attempt.attemptId,
    },body:JSON.stringify({
      type:'online',processing_mode:'manual',total_amount:total,external_reference:attempt.attemptId,
      payer:{email},items:[{title:'AFORO · Entradas de prueba',unit_price:total,quantity:1}],
      expiration_time:'PT5M',
      config:{online:{success_url:back,failure_url:back,pending_url:back,auto_return:'approved'}},
    })});
    const id=data.id;
    if(typeof id!=='string'||!orderPattern.test(id)||String(data.user_id)!==this.config.sellerId
      || data.country_code!=='PER'||data.currency!=='PEN'||data.external_reference!==attempt.attemptId
      ||parseCents(data.total_amount)!==attempt.totalCents||typeof data.checkout_url!=='string')
      throw new BusinessError(502,'MERCADO_PAGO_ORDER_INVALID','La orden no corresponde al ambiente de prueba esperado.');
    const url=URL.parse(data.checkout_url);
    if(!url || url.origin!=='https://www.mercadopago.com.pe' || url.username || url.password ||
      url.pathname!=='/checkout/v1/redirect' || url.searchParams.get('order_id')!==id)
      throw new BusinessError(502,'MERCADO_PAGO_CHECKOUT_INVALID','La URL de checkout de prueba no es válida.');
    return {id,url:url.href};
  }

  async accredited(attempt:SandboxAttempt){
    const providerOrderId=attempt.providerOrderId ?? '';
    if(!orderPattern.test(providerOrderId))return false;
    const response=await this.fetch('/v1/orders/'+providerOrderId);
    return isMercadoPagoSandboxSettlement(response,{providerOrderId,externalReference:attempt.attemptId,
      sellerId:this.config.sellerId,totalCents:attempt.totalCents});
  }
}

export function validMercadoPagoSignature(secret:string,id:string,requestId:unknown,header:unknown) {
  if(!orderPattern.test(id) || typeof requestId!=='string' || !/^[A-Za-z0-9-]{1,128}$/.test(requestId)
      || typeof header!=='string' || header.length>256)return false;
  const parts=header.split(',').map(token=>token.trim());
  const timestamps=parts.filter(token=>/^ts=\d{10}(\d{3})?$/.test(token));
  const signatures=parts.filter(token=>/^v1=[a-fA-F0-9]{64}$/.test(token));
  if(timestamps.length!==1 || signatures.length!==1)return false;
  const ts=timestamps[0].slice(3);
  const manifest=`id:${id.toLowerCase()};request-id:${requestId};ts:${ts};`;
  const computed=createHmac('sha256',secret).update(manifest).digest();
  return timingSafeEqual(computed,Buffer.from(signatures[0].slice(3),'hex'));
}
