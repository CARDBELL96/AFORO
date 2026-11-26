import { randomUUID } from 'node:crypto';
import type { SectorLookup } from '../../catalog/application/facade';
import { conflict, missing, type Sql, type Transaction } from '../../../shared';
import { assertQuantity, assertAvailability } from '../domain/rules';

export interface HoldInput { eventId: string; sectorId: string; quantity: number; }
export interface Reservation extends HoldInput {
  id: string; buyerId: string; unitCents: number; expiresAt: Date;
  status: 'PENDING_PAYMENT' | 'CONFIRMED' | 'EXPIRED';
}
export interface ReservationPort {
  lockBuyer(buyer: string, key: string, event: string): Promise<void>;
  lockBuyerEvent(buyer: string, event: string): Promise<void>;
  findKey(buyer: string, key: string): Promise<Reservation | undefined>;
  find(id: string): Promise<Reservation | undefined>;
  lockSector(event: string, sector: string): Promise<{capacity:number;sold:number;held:number}>;
  releaseExpired(event: string, sector: string): Promise<number>;
  dueSectors(): Promise<{eventId:string;sectorId:string}[]>;
  ownedQuantity(buyer: string, event: string): Promise<number>;
  add(id: string, buyer: string, input: HoldInput, cents: number, key: string): Promise<Reservation>;
  sell(reservation: Reservation): Promise<Reservation | null>;
}
export interface IReservationsModuleFacade {
  hold(buyer: string, key: string, input: HoldInput): Promise<Reservation>;
  confirm(db: Sql, id: string, buyer: string): Promise<Reservation | null>;
}
export class Reservations implements IReservationsModuleFacade {
  constructor(private tx: Transaction, private repository: (db:Sql)=>ReservationPort, private catalog: SectorLookup) {}
  async hold(buyer: string, key: string, input: HoldInput) {
    assertQuantity(input.quantity);
    const sector = await this.catalog.sector(input.eventId,input.sectorId);
    return this.tx(async db => {
      const repo = this.repository(db);
      await repo.lockBuyer(buyer,key,input.eventId);
      const old = await repo.findKey(buyer,key);
      if (old) {
        if (old.eventId!==input.eventId || old.sectorId!==input.sectorId || old.quantity!==input.quantity)
          throw conflict('IDEMPOTENCY_CONFLICT','La clave ya corresponde a otra selección.');
        await repo.lockSector(old.eventId,old.sectorId);
        await repo.releaseExpired(old.eventId,old.sectorId);
        return (await repo.find(old.id))!;
      }
      const {capacity,sold,held} = await repo.lockSector(input.eventId,input.sectorId);
      const released = await repo.releaseExpired(input.eventId,input.sectorId);
      assertAvailability(capacity,sold,held-released,await repo.ownedQuantity(buyer,input.eventId),input.quantity);
      return repo.add(randomUUID(),buyer,input,sector.priceCents,key);
    });
  }
  async confirm(db: Sql, id: string, buyer: string) {
    const repo = this.repository(db);
    const found = await repo.find(id);
    if (!found || found.buyerId!==buyer) throw missing();
    await repo.lockBuyerEvent(buyer,found.eventId);
    await repo.lockSector(found.eventId,found.sectorId);
    await repo.releaseExpired(found.eventId,found.sectorId);
    const current = (await repo.find(id))!;
    if (current.status === 'EXPIRED') return null;
    if (current.status !== 'PENDING_PAYMENT') throw conflict('ALREADY_CONFIRMED','La reserva ya tiene un pago.');
    return repo.sell(current);
  }
  async expire() {
    const due = await this.tx(db=>this.repository(db).dueSectors());
    let released = 0;
    for (const item of due) released += await this.tx(async db => {
      const repo=this.repository(db);
      await repo.lockSector(item.eventId,item.sectorId);
      return repo.releaseExpired(item.eventId,item.sectorId);
    });
    return released;
  }
}

