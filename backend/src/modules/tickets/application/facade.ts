import { randomUUID } from 'node:crypto';
import type { PaidOrder } from '../../payments/application/facade';
import { BusinessError } from '../../../shared';

export interface Ticket {id:string;orderId:string;ordinal:number;eventId:string;sectorId:string;token:string;}
export interface WalletEntry extends Ticket { unitCents: number; issuedAt: Date; admittedAt?: Date | null; revoked?: boolean }
export interface TicketPort {
  issue(ticket:Ticket):Promise<void>;
  order(id:string):Promise<Ticket[]>;
  find(id:string):Promise<Ticket|undefined>;
  revoked?(id:string):Promise<boolean>;
}
export interface TicketSigner {
  sign(event:string,payload:string):Promise<string>;
  verify(event:string,payload:string,signature:string):Promise<boolean>;
}
export interface ITicketsModuleFacade { verify(token:string,checkRevocation?:boolean):Promise<Ticket>; }
export interface TicketWalletPort {
  record(ticket: Ticket, buyerId: string, unitCents: number): Promise<void>;
  list(buyerId: string): Promise<WalletEntry[]>;
}
export class Tickets implements ITicketsModuleFacade {
  constructor(private repository:TicketPort,private signer:TicketSigner,private wallet?:TicketWalletPort) {}
  async issue(order:PaidOrder) {
    for (let ordinal=1;ordinal<=order.quantity;ordinal++) {
      const id=randomUUID();
      const payload=Buffer.from(JSON.stringify({tid:id,eid:order.eventId,zid:order.sectorId,hid:order.reservationId,iat:Date.now()})).toString('base64url');
      const token=`${payload}.${await this.signer.sign(order.eventId,payload)}`;
      const ticket={id,orderId:order.id,ordinal,eventId:order.eventId,sectorId:order.sectorId,token};
      await this.repository.issue(ticket);
      await this.wallet?.record(ticket,order.buyerId,order.totalCents/order.quantity);
    }
  }
  order(id:string) {return this.repository.order(id);}
  mine(buyerId:string) {return this.wallet?.list(buyerId) ?? Promise.resolve([]);}
  async verify(token:string,checkRevocation=false) {
    const invalid=()=>new BusinessError(400,'INVALID_TICKET','Este código no corresponde a una entrada válida de AFORO.');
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
    if (checkRevocation && await this.repository.revoked?.(ticket.id))
      throw new BusinessError(409,'TICKET_REVOKED','Esta entrada fue anulada y no permite el ingreso.');
    return ticket;
  }
}
