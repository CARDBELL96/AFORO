import { missing, type Sql } from '../../../shared';
import { TTL_SECONDS } from '../domain/rules';
import type { HoldInput, Reservation, ReservationPort } from '../application/facade';

const reservationColumns = 'id,buyer_id,event_id,sector_id,quantity,unit_cents,expires_at,status';

function map(row: Record<string, unknown>): Reservation {
  return {id:String(row.id),buyerId:String(row.buyer_id),eventId:String(row.event_id),sectorId:String(row.sector_id),
    quantity:Number(row.quantity),unitCents:Number(row.unit_cents),expiresAt:row.expires_at as Date,status:row.status as Reservation['status']};
}
export class PgReservations implements ReservationPort {
  constructor(private db: Sql) {}
  async availabilityForEvents(events: string[]) {
    if (!events.length) return [];
    const {rows}=await this.db.query(`SELECT event_id AS "eventId",sector_id AS id,capacity,sold_count AS sold,
      active_holds_count AS held FROM sector_inventory WHERE event_id=ANY($1::text[]) ORDER BY event_id,sector_id`,[events]);
    return rows.map(r=>({eventId:String(r.eventId),id:String(r.id),capacity:Number(r.capacity),sold:Number(r.sold),held:Number(r.held)}));
  }
  async availability(event: string) {
    const {rows}=await this.db.query(`SELECT sector_id AS id,capacity,sold_count AS sold,
      active_holds_count AS held FROM sector_inventory WHERE event_id=$1 ORDER BY sector_id`,[event]);
    return rows.map(r=>({id:String(r.id),capacity:Number(r.capacity),sold:Number(r.sold),held:Number(r.held)}));
  }
  async studioHolds(event:string) {
    const {rows}=await this.db.query(`SELECT id,sector_id AS "sectorId",quantity,0 AS cents,
      expires_at-make_interval(secs=>$2) AS at FROM reservations
      WHERE event_id=$1 AND status='PENDING_PAYMENT' AND expires_at>statement_timestamp()
      ORDER BY expires_at DESC,id LIMIT 1000`,[event,TTL_SECONDS]);
    return rows;
  }
  async initializeCapacity(event: string, sectors: readonly { id: string; capacity: number }[]) {
    if (!sectors.length) return;
    await this.db.query(
      `INSERT INTO sector_inventory(event_id,sector_id,capacity)
       SELECT $1, sector_id, capacity FROM unnest($2::text[], $3::integer[]) AS s(sector_id, capacity)`,
      [event, sectors.map(s => s.id), sectors.map(s => s.capacity)],
    );
  }
  async lockBuyer(buyer:string,key:string,event:string) {
    await this.db.query(
      'SELECT pg_advisory_xact_lock(hashtextextended($1,0)), pg_advisory_xact_lock(hashtextextended($2,0))',
      [`hold-key:${buyer}:${key}`,`buyer-event:${buyer}:${event}`],
    );
  }
  async lockBuyerEvent(buyer:string,event:string) {
    await this.db.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))',['buyer-event:'+buyer+':'+event]);
  }
  async findKey(buyer:string,key:string) {
    const {rows:[row]}=await this.db.query(`SELECT ${reservationColumns} FROM reservations WHERE buyer_id=$1 AND idempotency_key=$2`,[buyer,key]);
    return row && map(row);
  }
  async find(id:string) {
    const {rows:[row]}=await this.db.query(`SELECT ${reservationColumns} FROM reservations WHERE id=$1`,[id]);
    return row && map(row);
  }
  async quoteStock(event:string,sector:string,buyer:string) {
    const {rows:[row]}=await this.db.query(`SELECT i.capacity, i.sold_count AS sold,
      (SELECT COALESCE(sum(quantity),0) FROM reservations r WHERE r.event_id=$1 AND r.sector_id=$2
        AND r.status='PENDING_PAYMENT' AND r.expires_at>statement_timestamp()) AS held,
      (SELECT COALESCE(sum(quantity),0) FROM reservations r WHERE r.event_id=$1 AND r.buyer_id=$3
        AND (r.status='CONFIRMED' OR (r.status='PENDING_PAYMENT' AND r.expires_at>statement_timestamp()))) AS owned
      FROM sector_inventory i WHERE i.event_id=$1 AND i.sector_id=$2`,[event,sector,buyer]);
    if (!row) throw missing();
    return {capacity:Number(row.capacity),sold:Number(row.sold),held:Number(row.held),owned:Number(row.owned)};
  }
  async lockSector(event:string,sector:string) {
    const {rows:[row]}=await this.db.query('SELECT capacity,sold_count,active_holds_count FROM sector_inventory WHERE event_id=$1 AND sector_id=$2 FOR UPDATE',[event,sector]);
    if (!row) throw missing();
    return {capacity:Number(row.capacity),sold:Number(row.sold_count),held:Number(row.active_holds_count)};
  }
  async releaseExpired(event:string,sector:string) {
    const {rows:[row]}=await this.db.query(`WITH expired AS (
      UPDATE reservations SET status='EXPIRED' WHERE event_id=$1 AND sector_id=$2
      AND status='PENDING_PAYMENT' AND expires_at<=statement_timestamp() RETURNING quantity
    ) SELECT COALESCE(sum(quantity),0)::integer AS quantity FROM expired`,[event,sector]);
    const quantity=Number(row.quantity);
    if (quantity) await this.db.query('UPDATE sector_inventory SET active_holds_count=active_holds_count-$3 WHERE event_id=$1 AND sector_id=$2',[event,sector,quantity]);
    return quantity;
  }
  async dueSectors() {
    const {rows}=await this.db.query("SELECT DISTINCT event_id,sector_id FROM reservations WHERE status='PENDING_PAYMENT' AND expires_at<=statement_timestamp()");
    return rows.map(row=>({eventId:String(row.event_id),sectorId:String(row.sector_id)}));
  }
  async ownedQuantity(buyer:string,event:string) {
    const {rows:[row]}=await this.db.query(`SELECT COALESCE(sum(quantity),0) AS owned FROM reservations WHERE buyer_id=$1 AND event_id=$2
      AND (status='CONFIRMED' OR (status='PENDING_PAYMENT' AND expires_at>statement_timestamp()))`,[buyer,event]);
    return Number(row.owned);
  }
  async add(id:string,buyer:string,input:HoldInput,cents:number,key:string) {
    await this.db.query('UPDATE sector_inventory SET active_holds_count=active_holds_count+$3 WHERE event_id=$1 AND sector_id=$2',
      [input.eventId,input.sectorId,input.quantity]);
    const {rows:[row]}=await this.db.query(`INSERT INTO reservations VALUES ($1,$2,$3,$4,$5,$6,$7,
      statement_timestamp()+make_interval(secs=>$8),'PENDING_PAYMENT') RETURNING ${reservationColumns}`,
      [id,buyer,input.eventId,input.sectorId,input.quantity,cents,key,TTL_SECONDS]);
    return map(row);
  }
  async sell(reservation:Reservation) {
    const {rows:[row]}=await this.db.query(`UPDATE reservations SET status='CONFIRMED' WHERE id=$1 AND expires_at>statement_timestamp() RETURNING ${reservationColumns}`,[reservation.id]);
    if (!row) {await this.releaseExpired(reservation.eventId,reservation.sectorId);return null;}
    await this.db.query('UPDATE sector_inventory SET sold_count=sold_count+$3,active_holds_count=active_holds_count-$3 WHERE event_id=$1 AND sector_id=$2',
      [reservation.eventId,reservation.sectorId,reservation.quantity]);
    return map(row);
  }
}

