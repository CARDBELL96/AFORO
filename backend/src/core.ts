import { Pool } from 'pg';
import { CachedCatalog, CachedProjection, type CatalogCachePort } from './modules/catalog/application/cache-aside';
import { PgCatalog } from './modules/catalog/infrastructure/postgres';
import { Reservations } from './modules/reservations/application/facade';
import { PgReservations } from './modules/reservations/infrastructure/postgres';
import { Payments } from './modules/payments/application/facade';
import { PgPayments } from './modules/payments/infrastructure/postgres';
import { Tickets } from './modules/tickets/application/facade';
import { EventSigner, PgTickets, PgTicketWallet } from './modules/tickets/infrastructure/postgres';
import { Access } from './modules/access/application/facade';
import { PgAdmissions } from './modules/access/infrastructure/postgres';
import { DemoIdentity } from './modules/identity/infrastructure/jwt';
import type { Sql, Transaction } from './shared';
import { Accounts, type IdentityMail } from './modules/identity/application/accounts';
import { AccountCrypto } from './modules/identity/infrastructure/crypto';
import { PgIdentityRepository } from './modules/identity/infrastructure/postgres';
import { Organizations } from './modules/identity/application/organizations';
import { PgOrganizations } from './modules/identity/infrastructure/organizations';
import { StudioCatalog } from './modules/catalog/application/studio';
import { PgStudioCatalog } from './modules/catalog/infrastructure/studio';
import { clearOgImageCache } from './modules/catalog/infrastructure/og-image';
import { PgGateAssignments } from './modules/access/infrastructure/assignments';
import { MercadoPagoSandbox, type SandboxGateway } from './modules/payments/application/mercado-pago-sandbox';
import { PgSandboxOrders } from './modules/payments/infrastructure/mercado-pago-postgres';

export function createCore(pool:Pool, secret:string, operatorKey?:string,
  cache?:CatalogCachePort & {invalidate?():Promise<void>; scope?(suffix:string, ttlSeconds?:number):CatalogCachePort},
  accountConfig?: { secret: string; mail: IdentityMail },
  mercadoConfig?: {gateway:SandboxGateway;webhookSecret:string}) {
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
  const reservations=new Reservations(tx,db=>new PgReservations(db),db=>new PgCatalog(db));
  const payments=new Payments(tx,db=>new PgPayments(db),reservations);
  const tickets=(db:Sql)=>new Tickets(new PgTickets(db),new EventSigner(db),accountConfig ? new PgTicketWallet(db) : undefined);
  const access=new Access(tickets(pool),new PgAdmissions(tx));
  const identity=new DemoIdentity(secret,operatorKey);
  const identityRepository=accountConfig && new PgIdentityRepository(pool,tx);
  const accounts=identityRepository && accountConfig && new Accounts(identityRepository,new AccountCrypto(accountConfig.secret),accountConfig.mail);
  const dispatch=(id:string)=>tx(db=>new PgPayments(db).publish(id,order=>tickets(db).issue(order)));
  const mercadoPago=mercadoConfig && {secret:mercadoConfig.webhookSecret,checkout:new MercadoPagoSandbox(
    tx,db=>new PgSandboxOrders(db),(db,id,buyer)=>reservations.pendingForPayment(db,id,buyer),
    mercadoConfig.gateway,async attempt=>{
      const order=await payments.approve(attempt.buyerId,'mercado-pago:'+attempt.attemptId,
        attempt.reservationId,'card',attempt.attemptId);
      await dispatch(order.id);
      return order.id;
    },
  )};
  const organizations = new Organizations(new PgOrganizations(pool,tx),accountConfig?.mail.sendInvitation?.bind(accountConfig.mail));
  const studioStore = new PgStudioCatalog(pool);
  const studio = new StudioCatalog(studioStore,tx,db=>new PgStudioCatalog(db),
    (db,event,sectors)=>new PgReservations(db).initializeCapacity(event,sectors),
    async ()=>{ clearOgImageCache(); await cache?.invalidate?.(); });
  const loadPublished = async () => {
    const rows=await studioStore.published();
    const stock=await new PgReservations(pool).availabilityForEvents(rows.map(row=>String(row.id)));
    const bySector=new Map(stock.map(item=>[item.eventId+'\u0000'+item.id,item]));
    return rows.map(row=>{
      const details = row.details as Record<string,unknown>;
      const venue = (row.venue as {location?:Record<string,unknown>} | null)?.location ?? {};
      const id=String(row.id);
      return { id, slug:details.demo===true ? row.slug : id, title:details.name, startsOn:details.date, time:details.time,
        artist:details.artist, description:details.description, category:details.category, images:details.images,
        ...(details.demo===true ? {demo:true, territory:details.territory, originalSlug:details.originalSlug,
          tags:details.tags,accent:details.accent} : {}),
        venue:{ name:venue.name,city:venue.city,address:venue.address,district:venue.district,latitude:venue.latitude,longitude:venue.longitude },
        sectors:(details.sectors as {id:string;name:string;price:number}[]).map(sector=>{
          const current=bySector.get(id+'\u0000'+sector.id);
          return {id:sector.id,name:sector.name,priceCents:Math.round(sector.price*100),
            capacity:current?.capacity??0, available:current ? current.capacity-current.sold-current.held : 0};
        }) };
    });
  };
  const publishedTtl = Number(process.env.REDIS_PUBLISHED_TTL_SECONDS ?? 15);
  if (!Number.isInteger(publishedTtl) || publishedTtl < 1 || publishedTtl > 60)
    throw new Error('TTL de catálogo publicado fuera de 1–60 s.');
  const publishedCache = cache?.scope?.('published', publishedTtl);
  const publishedProjection = new CachedProjection(loadPublished, Array.isArray, publishedCache);
  return {identity,accounts,catalog,reservations,access,organizations,studio,mercadoPago,gates:new PgGateAssignments(pool),
    async studioOperations(organization:string,event:string,publicId:string,sector:string,query:string,page:number) {
      const wallet=new PgTicketWallet(pool);
      const gates=new PgGateAssignments(pool);
      const [tickets,buyers,activity,inventory]=await Promise.all([
        wallet.studioPage(publicId,sector,query,page),wallet.studioBuyers(publicId),
        gates.eventActivity(organization,event),new PgReservations(pool).availability(publicId),
      ]);
      const used=await gates.usedTickets(tickets.rows.map(ticket=>ticket.id));
      return {tickets:{...tickets,rows:tickets.rows.map(ticket=>({...ticket,used:used.has(ticket.id)}))},
        buyers,activity,inventory};
    },
    async studioMetrics(event:string, publicId:string) {
      const [inventory,revenueCents,attendance,payments,holds]=await Promise.all([
        new PgReservations(pool).availability(publicId),
        new PgPayments(pool).simulatedRevenue(publicId),
        new PgGateAssignments(pool).attendance(event),
        new PgPayments(pool).studioPayments(publicId),
        new PgReservations(pool).studioHolds(publicId),
      ]);
      return {inventory,revenueCents,...attendance,payments,holds};
    },
    published: () => publishedProjection.read(),
    publishedMetrics: () => publishedProjection.metrics(),
    wallet:(buyer:string)=>tickets(pool).mine(buyer),
    pruneIdentity:()=>identityRepository?.prune(),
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
