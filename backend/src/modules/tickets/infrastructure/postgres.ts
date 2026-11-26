import { generateKeyPairSync, sign, verify } from 'node:crypto';
import type { Sql } from '../../../shared';
import type { Ticket, TicketPort, TicketSigner } from '../application/facade';

const map=(r:Record<string,unknown>):Ticket=>({id:String(r.id),orderId:String(r.order_id),ordinal:Number(r.ordinal),
  eventId:String(r.event_id),sectorId:String(r.sector_id),token:String(r.token)});
export class PgTickets implements TicketPort {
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
