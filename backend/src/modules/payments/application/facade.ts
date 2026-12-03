import { randomUUID } from 'node:crypto';
import { conflict, type Sql, type Transaction } from '../../../shared';
import type { IReservationsModuleFacade } from '../../reservations/application/facade';

export type Method = 'card'|'yape'|'plin';
export interface PaidOrder { id:string; reservationId:string; buyerId:string; eventId:string; sectorId:string; quantity:number; totalCents:number; method:Method; }
export interface PaymentPort {
  lock(buyer:string,key:string,reservationId:string):Promise<void>;
  previous(buyer:string,key:string,reservationId:string):Promise<PaidOrder[]>;
  record(order:PaidOrder,key:string):Promise<void>;
  sandboxAttempt?(reservationId:string):Promise<string|undefined>;
}
export interface IPaymentsModuleFacade {
  approve(buyer:string, key:string, reservationId:string, method:Method):Promise<PaidOrder>;
}
export class Payments implements IPaymentsModuleFacade {
  constructor(private tx:Transaction,private repository:(db:Sql)=>PaymentPort,private reservations:IReservationsModuleFacade) {}
  async approve(buyer:string,key:string,reservationId:string,method:Method,sandboxAttempt?:string) {
    const result=await this.tx(async db=>{
      const repo=this.repository(db);
      await repo.lock(buyer,key,reservationId);
      if(await repo.sandboxAttempt?.(reservationId)!==sandboxAttempt)
        throw conflict('PAYMENT_CHANNEL_LOCKED','Esta reserva pertenece a otro canal de pago.');
      const previous=await repo.previous(buyer,key,reservationId);
      if (previous.length) {
        const [old]=previous;
        if (previous.length!==1 || old.reservationId!==reservationId || old.method!==method)
          throw conflict('IDEMPOTENCY_CONFLICT','La clave o reserva ya corresponde a otro pago.');
        return old;
      }
      const reservation=await this.reservations.confirm(db,reservationId,buyer);
      if (!reservation) return null;
      const order={id:randomUUID(),reservationId,buyerId:buyer,eventId:reservation.eventId,sectorId:reservation.sectorId,
        totalCents:reservation.unitCents*reservation.quantity,quantity:reservation.quantity,method};
      await repo.record(order,key);
      return order;
    });
    if (!result) throw conflict('RESERVATION_EXPIRED','La reserva venció. Inicia una nueva compra.');
    return result;
  }
}
