import { Pool } from 'pg';
import { CachedCatalog, type CatalogCachePort } from './modules/catalog/application/cache-aside';
import { PgCatalog } from './modules/catalog/infrastructure/postgres';
import { Reservations } from './modules/reservations/application/facade';
import { PgReservations } from './modules/reservations/infrastructure/postgres';
import { Payments } from './modules/payments/application/facade';
import { PgPayments } from './modules/payments/infrastructure/postgres';
import { Tickets } from './modules/tickets/application/facade';
import { EventSigner, PgTickets } from './modules/tickets/infrastructure/postgres';
import { Access } from './modules/access/application/facade';
import { PgAdmissions } from './modules/access/infrastructure/postgres';
import { DemoIdentity } from './modules/identity/infrastructure/jwt';
import type { Sql, Transaction } from './shared';

export function createCore(pool:Pool, secret:string, operatorKey?:string, cache?:CatalogCachePort) {
  const tx:Transaction=async run=>{
    const db=await pool.connect();
    try {
      await db.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      const value=await run(db);
      await db.query('COMMIT');
      return value;
    } catch(error) {
      await db.query('ROLLBACK');
      throw error;
    } finally {db.release();}
  };
  const source=new PgCatalog(pool);
  const catalog=new CachedCatalog(source,cache);
  const reservations=new Reservations(tx,db=>new PgReservations(db),source);
  const payments=new Payments(tx,db=>new PgPayments(db),reservations);
  const tickets=(db:Sql)=>new Tickets(new PgTickets(db),new EventSigner(db));
  const access=new Access(tickets(pool),new PgAdmissions(tx));
  const identity=new DemoIdentity(secret,operatorKey);
  const dispatch=(id:string)=>tx(db=>new PgPayments(db).publish(id,order=>tickets(db).issue(order)));
  return {identity,catalog,reservations,access,
    async approve(...args:Parameters<typeof payments.approve>) {
      const order=await payments.approve(...args);
      await dispatch(order.id);
      return {order,tickets:await tickets(pool).order(order.id),simulation:true};
    },
    async maintain() {
      await reservations.expire();
      for (const id of await new PgPayments(pool).pending()) await dispatch(id);
    }
  };
}
export type Core=ReturnType<typeof createCore>;
