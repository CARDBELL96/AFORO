import { conflict, type Sql } from '../../../shared';
import type { SandboxAttempt, SandboxOrdersPort } from '../application/mercado-pago-sandbox';

function map(row:Record<string,unknown>|undefined):SandboxAttempt|undefined {
  if(!row)return;
  return {reservationId:String(row.reservation_id),buyerId:String(row.buyer_id),attemptId:String(row.attempt_id),
    totalCents:Number(row.total_cents),expiresAt:row.expires_at as Date,
    state:row.state as SandboxAttempt['state'],checkoutUrl:row.checkout_url as string|undefined,
    providerOrderId:row.provider_order_id as string|undefined,paidOrderId:row.paid_order_id as string|undefined};
}

export class PgSandboxOrders implements SandboxOrdersPort {
  constructor(private readonly db:Sql){}
  async lock(reservation:string){
    await this.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['payment-reservation:'+reservation]);
  }
  async find(reservation:string){
    return map((await this.db.query('SELECT * FROM payment_sandbox_orders WHERE reservation_id=$1',[reservation])).rows[0]);
  }
  async byProvider(id:string){
    return map((await this.db.query('SELECT * FROM payment_sandbox_orders WHERE provider_order_id=$1',[id])).rows[0]);
  }
  async add(attempt:SandboxAttempt){
    await this.db.query(`INSERT INTO payment_sandbox_orders(reservation_id,buyer_id,attempt_id,total_cents,expires_at)
      VALUES ($1,$2,$3,$4,$5)`,[attempt.reservationId,attempt.buyerId,attempt.attemptId,attempt.totalCents,attempt.expiresAt]);
  }
  async connect(attempt:SandboxAttempt,order:{id:string;url:string}){
    const result=await this.db.query(`UPDATE payment_sandbox_orders SET provider_order_id=$2,checkout_url=$3
      WHERE attempt_id=$1 AND (provider_order_id IS NULL OR provider_order_id=$2)`,[attempt.attemptId,order.id,order.url]);
    if(!result.rowCount)throw conflict('PAYMENT_PROVIDER_MISMATCH','La orden no coincide con el intento registrado.');
  }
  async finish(id:string,state:'paid'|'expired',orderId?:string){
    await this.db.query(`UPDATE payment_sandbox_orders SET state=$2,paid_order_id=$3
      WHERE attempt_id=$1 AND state='pending'`,[id,state,orderId??null]);
  }
}
