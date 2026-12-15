import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Pool } from 'pg';
import { invalidateConfiguredCatalog } from '../modules/catalog/infrastructure/redis';

type SeedEvent={id:string;slug:string;title:string;sectors:{id:string;name:string;priceCents:number;capacity:number}[]};
export async function migrate(pool:Pool, schemaPath=resolve(__dirname,'../../schema.sql')) {
  const migrations = [
    ['001-sprint2-baseline', schemaPath],
    ['002-identity', resolve(__dirname,'../../migrations/002-identity.sql')],
    ['003-ecosystem', resolve(__dirname,'../../migrations/003-ecosystem.sql')],
    ['004-identity-profile', resolve(__dirname,'../../migrations/004-identity-profile.sql')],
    ['005-organization-member-status', resolve(__dirname,'../../migrations/005-organization-member-status.sql')],
    ['006-identity-avatar', resolve(__dirname,'../../migrations/006-identity-avatar.sql')],
    ['007-organization-revocation', resolve(__dirname,'../../migrations/007-organization-revocation.sql')],
    ['008-organization-contact', resolve(__dirname,'../../migrations/008-organization-contact.sql')],
    ['009-access-assignment-revocation', resolve(__dirname,'../../migrations/009-access-assignment-revocation.sql')],
    ['010-organization-invitations', resolve(__dirname,'../../migrations/010-organization-invitations.sql')],
    ['011-global-administration', resolve(__dirname,'../../migrations/011-global-administration.sql')],
    ['012-administration-controls', resolve(__dirname,'../../migrations/012-administration-controls.sql')],
    ['013-mercado-pago-test', resolve(__dirname,'../../migrations/013-mercado-pago-test.sql')],
    ['014-admin-accounts-and-password-rotation', resolve(__dirname,'../../migrations/014-admin-accounts-and-password-rotation.sql')],
    ['015-lifecycle-and-admin-management', resolve(__dirname,'../../migrations/015-lifecycle-and-admin-management.sql')],
    ['016-buyer-profile', resolve(__dirname,'../../migrations/016-buyer-profile.sql')],
    ['017-identity-staff-profile', resolve(__dirname,'../../migrations/017-identity-staff-profile.sql')],
  ];
  return transaction(pool,async db=>{
    await db.query("SELECT pg_advisory_xact_lock(hashtextextended('aforo.schema-migration',0))");
    await db.query(`CREATE TABLE IF NOT EXISTS aforo_schema_migrations (
      version text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now()
    )`);
    let changed=false;
    for (const [version,path] of migrations) {
      const sql=readFileSync(path,'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
      const checksum=createHash('sha256').update(sql).digest('hex');
      const stored=await db.query('SELECT checksum FROM aforo_schema_migrations WHERE version=$1',[version]);
      if (stored.rows[0]) {
        if (stored.rows[0].checksum!==checksum) throw new Error('La migración '+version+' ya aplicada tiene otra huella.');
        continue;
      }
      await db.query(sql);
      await db.query('INSERT INTO aforo_schema_migrations(version,checksum) VALUES ($1,$2)',[version,checksum]);
      changed=true;
    }
    return changed;
  });
}

export async function seed(pool:Pool,events:SeedEvent[]) {
  await transaction(pool,async db=>{
    await db.query("SELECT pg_advisory_xact_lock(hashtextextended('aforo.catalog-seed',0))");
    for (const event of events) {
      await db.query('INSERT INTO catalog_events(id,slug,title) VALUES ($1,$2,$3) ON CONFLICT (id) DO NOTHING',
        [event.id,event.slug,event.title]);
      for (const sector of event.sectors) {
        await db.query('INSERT INTO catalog_sectors(event_id,id,name,price_cents) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
          [event.id,sector.id,sector.name,sector.priceCents]);
        await db.query('INSERT INTO sector_inventory(event_id,sector_id,capacity) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
          [event.id,sector.id,sector.capacity]);
      }
    }
  });
}
async function transaction<T>(pool:Pool,body:(db:import('pg').PoolClient)=>Promise<T>):Promise<T> {
  const db=await pool.connect();
  try {
    await db.query('BEGIN');
    const result=await body(db);
    await db.query('COMMIT');
    return result;
  } catch(error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {db.release();}
}

async function main() {
  const command=process.argv[2];
  if (command!=='migrate' && command!=='deploy') throw new Error('Usa migrate o deploy.');
  if (!process.env.DATABASE_URL) throw new Error('Configura DATABASE_URL.');
  if (process.env.AFORO_SEED_DEMO!==undefined && !['0','1'].includes(process.env.AFORO_SEED_DEMO))
    throw new Error('AFORO_SEED_DEMO admite solo 0 o 1.');
  const withSeed=command==='deploy' && process.env.AFORO_SEED_DEMO==='1';
  const events=withSeed?JSON.parse(readFileSync(resolve(__dirname,'../demo-catalog.json'),'utf8')) as SeedEvent[]:[];
  const pool=new Pool({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:5000,max:1});
  try {
    console.log(await migrate(pool)?'Migraciones registradas.':'Migraciones ya aplicadas.');
    if (withSeed) {
      await seed(pool,events);
      try {await invalidateConfiguredCatalog();}
      catch {console.warn('Seed confirmado. Redis no respondió; la proyección existente caducará por TTL.');}
      console.log('Catálogo DEMO conciliado: '+events.length+' propuestas.');
    }
  } finally {await pool.end();}
}
if (require.main===module) void main().catch(error=>{
  console.error('Falló la preparación de PostgreSQL:',error.code??error.message);
  process.exitCode=1;
});
