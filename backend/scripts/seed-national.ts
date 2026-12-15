import { createHash } from 'node:crypto';
import { Pool, type PoolClient } from 'pg';
import { buildWeb11Catalog, eventMeta, TERRITORY_QUOTAS } from '../../lab/src/web11/data/web11-catalog';
import { EVENTS, type AforoEvent } from '../../apps/web/src/data/events';
import { migrate } from '../src/db/deploy';
import { invalidateConfiguredCatalog } from '../src/modules/catalog/infrastructure/redis';
import { nationalPoster } from './national-poster';

const organization = '02300000-0000-4000-8000-000000000001';
const groups = [
  {id:'rock-indie',total:35,title:'Sesiones de guitarras',artists:['Arctic Monkeys','The Strokes','The 1975','Cigarettes After Sex','Coldplay','Radiohead','Gorillaz','Tame Impala','Mar de Copas','Libido']},
  {id:'cumbia-chicha',total:35,title:'Baile de cumbia y chicha',artists:['Chechito','Grupo 5','Corazón Serrano','Agua Marina','Los Mirlos','Armonía 10','Los Shapis']},
  {id:'folclore',total:30,title:'Peña de música andina',artists:['Uchpa',"Pelo D’Ambrosio",'Damaris','William Luna','Manuelcha Prado']},
  {id:'urbana',total:25,title:'Encuentro urbano',artists:[]},
  {id:'electronica',total:20,title:'Laboratorio de electrónica',artists:[]},
  {id:'festivales',total:20,title:'Carnaval y cultura en vivo',artists:[]},
  {id:'fiestas',total:15,title:'Noche de salsa tropical',artists:[]},
  {id:'metal-punk',total:10,title:'Festival independiente de metal y punk',artists:[]},
  {id:'jazz-acustica',total:10,title:'Concierto universitario de jazz y acústica',artists:[]},
] as const;

function stableUuid(key: string) {
  const hash=createHash('sha256').update('aforo-023:'+key).digest('hex');
  return `${hash.slice(0,8)}-${hash.slice(8,12)}-4${hash.slice(13,16)}-8${hash.slice(17,20)}-${hash.slice(20,32)}`;
}

function nationalCatalog() {
  const lab=buildWeb11Catalog();
  const byTerritory=TERRITORY_QUOTAS.map(quota=>lab.filter(event=>
    eventMeta(event.id)?.isSyntheticDemo && eventMeta(event.id)?.territoryUnit===quota.unit));
  const pools=byTerritory.flatMap(events=>events.slice(0,1));
  const rest=byTerritory.flatMap(events=>events.slice(1)).sort((a,b)=>
    createHash('sha256').update(a.id).digest('hex').localeCompare(createHash('sha256').update(b.id).digest('hex')));
  const counters=groups.map(group=>({remaining:Number(group.total),assigned:0}));
  const base=EVENTS.map(event=>{
    const family=groups.findIndex(group=>group.id===(event.genre==='cultura'?'festivales':event.genre));
    counters[family]!.remaining--;
    return {event,family,original:true};
  });
  const synthetic=[...pools,...rest].slice(0,200-base.length).map((event,index)=>{
    const family=counters.reduce((best,current,i)=>current.remaining>counters[best]!.remaining?i:best,0);
    const counter=counters[family]!;
    const group=groups[family]!;
    counter.remaining--;
    const artist=group.artists[counter.assigned++ % Math.max(group.artists.length,1)];
    return {event:{...event,artist:artist ?? event.artist,
      title:artist ? `${artist} · ${group.title} en ${event.city}` : `${group.title} · ${event.title} · ${event.code}`,
      genre:event.genre, tags:[group.title,event.city,'demo'], startsAt:futureDate(12+index,event.startsAt.slice(11,16)),
    },family,original:false};
  });
  const extras=rest.slice(synthetic.length-pools.length).map((event,index)=>{
    const family=index % groups.length;
    const group=groups[family]!;
    return {event:{...event,title:`${group.title} · ${event.title} · ${event.code}`,
      startsAt:futureDate(18+index,event.startsAt.slice(11,16))},family,original:false};
  });
  return [...base,...synthetic,...extras];
}

function futureDate(days: number, time: string) {
  return new Date(Date.now()+days*86_400_000).toISOString().slice(0,10)+'T'+time+':00-05:00';
}

async function insertEvent(db: PoolClient, event: AforoEvent, family: number, original: boolean, sequence: number) {
  const meta=eventMeta(event.id);
  if (!meta) throw new Error('Falta referencia territorial para '+event.id);
  const startsAt=original ? futureDate(9+sequence,event.startsAt.slice(11,16)) : event.startsAt;
  const id=original ? event.id : 'demo-023-'+event.id;
  const uid=stableUuid(id);
  const venueId=stableUuid(id+':venue');
  const mediaId=stableUuid(id+':art');
  const group=groups[family]!;
  const sectors=event.tiers.map((tier,i)=>({
    id:tier.id,name:tier.name,price:tier.price,capacity:tier.status==='sold_out'?0:160-i*36,
  }));
  const venue={name:event.venue,location:{name:event.venue,city:event.city,district:event.district,ubigeo:meta.ubigeo,
    address:`${event.district || event.city} · Recinto referencial DEMO`}};
  const description=`Simulación académica de ${group.title.toLowerCase()} en ${event.city}. `+
    (original ? event.description[0]+' ' : '')+
    'Cartel, recinto, fecha y entradas referenciales. Sin contratación, concierto confirmado ni afiliación.';
  const details={name:event.title,artist:event.artist,date:startsAt.slice(0,10),time:startsAt.slice(11,16),
    category:group.id,description,sectors, venueId,
    images:{cover:mediaId,banner:mediaId}, demo:true,
    territory:{...meta,district:event.district||meta.district}, originalSlug:original?event.slug:undefined,
    tags:event.tags, accent:event.accent};
  if (!(await db.query('SELECT id FROM catalog_events WHERE id=$1',[id])).rowCount) {
    await db.query('INSERT INTO catalog_events(id,slug,title) VALUES ($1,$2,$3)',[id,event.slug,event.title]);
    for (const sector of sectors) {
      await db.query('INSERT INTO catalog_sectors(event_id,id,name,price_cents) VALUES ($1,$2,$3,$4)',
        [id,sector.id,sector.name,Math.round(sector.price*100)]);
      await db.query('INSERT INTO sector_inventory(event_id,sector_id,capacity) VALUES ($1,$2,$3)',[id,sector.id,sector.capacity]);
    }
  }
  await db.query('INSERT INTO catalog_venues(id,organization_id,details) VALUES ($1,$2,$3)',[venueId,organization,venue]);
  await db.query('INSERT INTO catalog_media(id,organization_id,media_type,content) VALUES ($1,$2,$3,$4)',
    [mediaId,organization,'image/png',nationalPoster(id,family)]);
  await db.query(`INSERT INTO catalog_studio_events(id,organization_id,venue_id,details,published_event_id,venue_snapshot)
    VALUES ($1,$2,$3,$4,$5,$6)`,[uid,organization,venueId,details,id,venue]);
}

async function main() {
  const connectionString=process.env.DATABASE_URL;
  const url=connectionString && URL.parse(connectionString);
  const allowCloud=process.env.AFORO_ALLOW_CLOUD_SEED==='1';
  const isLoopback=Boolean(url && ['postgres:','postgresql:'].includes(url.protocol) && ['localhost','127.0.0.1','[::1]'].includes(url.hostname)
    && ['/aforo_national_demo','/aforo_national_test'].includes(url.pathname) && !url.search && !url.hash);
  const isAuthorizedNeon=Boolean(allowCloud && url && ['postgres:','postgresql:'].includes(url.protocol)
    && url.hostname.endsWith('.neon.tech') && !url.hostname.includes('-pooler') && url.searchParams.get('sslmode')==='verify-full');
  if (!isLoopback && !isAuthorizedNeon)
    throw new Error('Usa PostgreSQL de loopback (aforo_national_demo/aforo_national_test) o Neon directo con sslmode=verify-full y AFORO_ALLOW_CLOUD_SEED=1.');
  if (process.env.REDIS_URL) {
    const redis=URL.parse(process.env.REDIS_URL);
    const isLocalRedis=Boolean(redis && ['localhost','127.0.0.1','[::1]'].includes(redis.hostname));
    const isCloudRedis=Boolean(allowCloud && redis && redis.protocol==='rediss:');
    if (!isLocalRedis && !isCloudRedis) throw new Error('Redis debe estar en loopback o usar TLS (rediss://) con AFORO_ALLOW_CLOUD_SEED=1.');
  }
  const pool=new Pool({connectionString,max:2,connectionTimeoutMillis:10000});
  try {
    await migrate(pool);
    const catalog=nationalCatalog();
    const db=await pool.connect();
    try {
      await db.query('BEGIN');
      await db.query("SELECT pg_advisory_xact_lock(hashtextextended('aforo.catalog-seed',0))");
      await db.query('LOCK TABLE catalog_studio_events IN SHARE ROW EXCLUSIVE MODE');
      const rows=(await db.query(`SELECT e.published_event_id AS id,c.slug,c.title,e.lifecycle_status AS status,
          e.details->>'date' AS date, e.details->>'originalSlug' AS original_slug
        FROM catalog_studio_events e JOIN catalog_events c ON c.id=e.published_event_id`)).rows;
      const occupied=new Set(rows.flatMap(row=>[row.id,row.slug,row.title,row.original_slug].filter(Boolean)));
      const today=new Date(Date.now()-18_000_000).toISOString().slice(0,10);
      let active=rows.filter(row=>row.status==='active' && row.date>=today).length;
      let inserted=0;
      if (active<200) await db.query('INSERT INTO identity_organizations VALUES ($1,$2) ON CONFLICT DO NOTHING',
        [organization,'AFORO · Catálogo académico nacional']);
      for (const [index,{event,family,original}] of catalog.entries()) {
        if (active>=200) break;
        const id=original ? event.id : 'demo-023-'+event.id;
        if ([id,event.slug,event.title].some(value=>occupied.has(value))) continue;
        const [existing]=(await db.query('SELECT id,slug FROM catalog_events WHERE id=$1 OR slug=$2',[id,event.slug])).rows;
        if (existing && (!original || existing.id!==id || existing.slug!==event.slug)) continue;
        await insertEvent(db,event,family,original,index);
        for (const value of [id,event.slug,event.title]) occupied.add(value);
        active++;
        inserted++;
      }
      await db.query('COMMIT');
      console.log(JSON.stringify({active,inserted,target:200,exception:active===200?undefined:'Se conservaron las publicaciones y relaciones existentes.'}));
    } catch (error) {
      await db.query('ROLLBACK');
      throw error;
    } finally { db.release(); }
    try { await invalidateConfiguredCatalog(); }
    catch { console.warn('Seed confirmado. La caché local caducará por TTL.'); }
  } finally { await pool.end(); }
}

void main().catch(error=>{ console.error(error instanceof Error?error.message:'Falló el seed nacional.'); process.exitCode=1; });
