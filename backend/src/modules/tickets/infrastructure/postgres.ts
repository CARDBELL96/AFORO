import { generateKeyPairSync, sign, verify } from 'node:crypto';
import type { Sql } from '../../../shared';
import type { Ticket, TicketPort, TicketSigner, TicketWalletPort } from '../application/facade';

const map=(r:Record<string,unknown>):Ticket=>({id:String(r.id),orderId:String(r.order_id),ordinal:Number(r.ordinal),
  eventId:String(r.event_id),sectorId:String(r.sector_id),token:String(r.token)});
export class PgTickets implements TicketPort {
  async revoked(id:string) {
    const {rowCount}=await this.db.query('SELECT 1 FROM ticket_revocations WHERE ticket_id=$1',[id]);
    return rowCount===1;
  }
  constructor(private db:Sql) {}
  async issue(t:Ticket) {
    await this.db.query('INSERT INTO tickets VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT(order_id,ordinal) DO NOTHING',
      [t.id,t.orderId,t.ordinal,t.eventId,t.sectorId,t.token]);
  }
  async order(id:string) {
    return (await this.db.query('SELECT * FROM tickets WHERE order_id=$1 ORDER BY ordinal',[id])).rows.map(map);
  }
  async find(id:string) {
    const {rows:[row]}=await this.db.query('SELECT * FROM tickets WHERE id=$1',[id]);
    return row && map(row);
  }
}
export class PgTicketWallet implements TicketWalletPort {
  constructor(private db:Sql) {}
  async studioPage(event:string,sector:string,query:string,page:number) {
    const {rows}=await this.db.query(`SELECT t.id,t.order_id AS "orderId",t.sector_id AS "sectorId",
      w.issued_at AS "issuedAt", w.unit_cents AS "unitCents",
      (r.ticket_id IS NOT NULL) AS revoked,
      (a.ticket_id IS NOT NULL) AS admitted,
      a.admitted_at AS "admittedAt"
      FROM tickets t LEFT JOIN ticket_wallet_entries w ON w.ticket_id=t.id
      LEFT JOIN ticket_revocations r ON r.ticket_id=t.id
      LEFT JOIN access_admissions a ON a.ticket_id=t.id
      WHERE t.event_id=$1 AND ($2='' OR t.sector_id=$2)
        AND ($3='' OR strpos(t.id::text,$3)>0 OR strpos(t.order_id::text,$3)>0)
      ORDER BY t.id LIMIT 26 OFFSET $4`,[event,sector,query,page*25]);
    return {rows:rows.slice(0,25),hasMore:rows.length>25};
  }
  async studioBuyers(event:string) {
    const {rows}=await this.db.query(`SELECT t.sector_id AS "sectorId",count(DISTINCT w.buyer_id)::int AS buyers,
      count(*)::int AS issued,
      count(a.ticket_id)::int AS admitted
      FROM tickets t LEFT JOIN ticket_wallet_entries w ON w.ticket_id=t.id
      LEFT JOIN access_admissions a ON a.ticket_id=t.id
      WHERE t.event_id=$1 GROUP BY GROUPING SETS ((t.sector_id),())`,[event]);
    return rows;
  }
  async record(ticket:Ticket,buyerId:string,unitCents:number) {
    await this.db.query(`INSERT INTO ticket_wallet_entries(ticket_id,buyer_id,unit_cents)
      VALUES ($1,$2,$3) ON CONFLICT (ticket_id) DO NOTHING`,[ticket.id,buyerId,unitCents]);
  }
  async list(buyerId:string) {
    const {rows}=await this.db.query(`SELECT t.*,w.unit_cents,w.issued_at,a.admitted_at,(r.ticket_id IS NOT NULL) AS revoked
      FROM ticket_wallet_entries w
      JOIN tickets t ON t.id=w.ticket_id
      LEFT JOIN access_admissions a ON a.ticket_id=t.id
      LEFT JOIN ticket_revocations r ON r.ticket_id=t.id
      WHERE w.buyer_id=$1 ORDER BY w.issued_at DESC,t.ordinal`,[buyerId]);
    return rows.map(row=>({
      ...map(row),
      unitCents:Number(row.unit_cents),
      issuedAt:row.issued_at as Date,
      admittedAt:(row.admitted_at as Date | null) ?? null,
      revoked:Boolean(row.revoked),
    }));
  }
}
export class EventSigner implements TicketSigner {
  constructor(private db:Sql) {}
  async sign(event:string,payload:string) {
    let {rows:[key]}=await this.db.query('SELECT private_pem FROM ticket_keys WHERE event_id=$1',[event]);
    if (!key) {
      const {privateKey,publicKey}=generateKeyPairSync('ed25519');
      await this.db.query('INSERT INTO ticket_keys VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
        [event,privateKey.export({type:'pkcs8',format:'pem'}),publicKey.export({type:'spki',format:'pem'})]);
      ({rows:[key]}=await this.db.query('SELECT private_pem FROM ticket_keys WHERE event_id=$1',[event]));
    }
    return sign(null,Buffer.from(payload),String(key.private_pem)).toString('base64url');
  }
  async verify(event:string,payload:string,signature:string) {
    const {rows:[key]}=await this.db.query('SELECT public_pem FROM ticket_keys WHERE event_id=$1',[event]);
    return !!key && verify(null,Buffer.from(payload),String(key.public_pem),Buffer.from(signature,'base64url'));
  }
}
