import type { Sql } from '../../../shared';
import type { PaidOrder, PaymentPort } from '../application/facade';

export class PgPayments implements PaymentPort {
  constructor(private db:Sql) {}
  async simulatedRevenue(event:string) {
    const {rows:[row]}=await this.db.query(`SELECT COALESCE(sum(p.total_cents),0) AS cents
      FROM payments p JOIN outbox_events o ON o.id=p.id WHERE o.payload->>'eventId'=$1`,[event]);
    return Number(row.cents);
  }
  async studioPayments(event:string) {
    const {rows}=await this.db.query(`SELECT p.id,p.total_cents AS cents,p.method,COALESCE(p.created_at,o.processed_at) AS at,
      o.payload->>'sectorId' AS "sectorId", (o.payload->>'quantity')::int AS quantity
      FROM payments p JOIN outbox_events o ON o.id=p.id WHERE o.payload->>'eventId'=$1
      ORDER BY COALESCE(p.created_at,o.processed_at) DESC NULLS LAST,p.id LIMIT 1000`,[event]);
    return rows;
  }
  async lock(buyer:string,key:string,reservationId:string) {
    for (const value of [`payment-key:${buyer}:${key}`,`payment-reservation:${reservationId}`])
      await this.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',[value]);
  }
  async previous(buyer:string,key:string,reservationId:string) {
    const {rows}=await this.db.query(`SELECT o.payload FROM payments p JOIN outbox_events o ON o.id=p.id
      WHERE p.buyer_id=$1 AND (p.idempotency_key=$2 OR p.reservation_id=$3)`,[buyer,key,reservationId]);
    return rows.map(row=>row.payload as PaidOrder);
  }
  async sandboxAttempt(reservationId:string) {
    const {rows:[row]}=await this.db.query('SELECT attempt_id FROM payment_sandbox_orders WHERE reservation_id=$1',[reservationId]);
    return row?.attempt_id as string|undefined;
  }
  async record(order:PaidOrder,key:string) {
    await this.db.query('INSERT INTO payments(id,reservation_id,buyer_id,idempotency_key,method,total_cents) VALUES ($1,$2,$3,$4,$5,$6)',
      [order.id,order.reservationId,order.buyerId,key,order.method,order.totalCents]);
    await this.db.query('INSERT INTO outbox_events(id,payload) VALUES ($1,$2)',[order.id,JSON.stringify(order)]);
  }
  async publish(id:string,handler:(order:PaidOrder)=>Promise<void>) {
    const {rows:[event]}=await this.db.query('SELECT payload,processed_at FROM outbox_events WHERE id=$1 FOR UPDATE',[id]);
    if (!event || event.processed_at) return;
    await handler(event.payload as PaidOrder);
    await this.db.query('UPDATE outbox_events SET processed_at=statement_timestamp() WHERE id=$1',[id]);
  }
  async pending() {
    return (await this.db.query('SELECT id FROM outbox_events WHERE processed_at IS NULL LIMIT 100')).rows.map(row=>String(row.id));
  }
}
