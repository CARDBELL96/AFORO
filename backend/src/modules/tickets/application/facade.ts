import { randomUUID } from 'node:crypto';
import type { PaidOrder } from '../../payments/application/facade';
import { BusinessError } from '../../../shared';

export interface Ticket {id:string;orderId:string;ordinal:number;eventId:string;sectorId:string;token:string;}
export interface TicketPort {
  issue(ticket:Ticket):Promise<void>;
  order(id:string):Promise<Ticket[]>;
  find(id:string):Promise<Ticket|undefined>;
}
export interface TicketSigner {
  sign(event:string,payload:string):Promise<string>;
  verify(event:string,payload:string,signature:string):Promise<boolean>;
}
export interface ITicketsModuleFacade { verify(token:string):Promise<Ticket>; }
export class Tickets implements ITicketsModuleFacade {
  constructor(private repository:TicketPort,private signer:TicketSigner) {}
  async issue(order:PaidOrder) {
    for (let ordinal=1;ordinal<=order.quantity;ordinal++) {
      const id=randomUUID();
      const payload=Buffer.from(JSON.stringify({tid:id,eid:order.eventId,zid:order.sectorId,hid:order.reservationId,iat:Date.now()})).toString('base64url');
      const token=`${payload}.${await this.signer.sign(order.eventId,payload)}`;
      await this.repository.issue({id,orderId:order.id,ordinal,eventId:order.eventId,sectorId:order.sectorId,token});
    }
  }
  order(id:string) {return this.repository.order(id);}
  async verify(token:string) {
    const invalid=()=>new BusinessError(400,'INVALID_TICKET','Firma o boleto inválido.');
    const parts=token.split('.');
    if (parts.length!==2 || !parts.every(part=>/^[\w-]+$/.test(part))) throw invalid();
    const [payload,signature]=parts;
    let claims: unknown;
    try {claims=JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));} catch {throw invalid();}
    if (!claims || typeof claims!=='object' || !('tid' in claims) || !('eid' in claims) ||
      typeof claims.tid!=='string' || typeof claims.eid!=='string' || !/^[a-f0-9-]{36}$/i.test(claims.tid)) throw invalid();
    if (!await this.signer.verify(claims.eid,payload,signature)) throw invalid();
    const ticket=await this.repository.find(claims.tid);
    if (!ticket || ticket.token!==token) throw invalid();
    return ticket;
  }
}
