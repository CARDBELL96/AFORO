import { invalidateConfiguredCatalog } from '../src/modules/catalog/infrastructure/redis';
import { Pool } from 'pg';
import { readFileSync } from 'node:fs';
import { EVENTS } from '../../frontend/src/data/events';

async function run() {
  if (!process.env.DATABASE_URL) throw new Error('Configura DATABASE_URL.');
  const pool=new Pool({connectionString:process.env.DATABASE_URL});
  const client=await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(readFileSync('schema.sql','utf8').replace(/^\uFEFF/,''));
    for(const event of EVENTS) {
      await client.query('INSERT INTO catalog_events VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',[event.id,event.slug,event.title]);
      for(const tier of event.tiers) {
        await client.query('INSERT INTO catalog_sectors VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
          [event.id,tier.id,tier.name,Math.round(tier.price*100)]);
        await client.query('INSERT INTO sector_inventory(event_id,sector_id,capacity) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
          [event.id,tier.id,tier.status==='sold_out'?0:100]);
      }
    }
    await client.query('COMMIT');
  } catch(error) {await client.query('ROLLBACK');throw error;}
  finally {client.release();await pool.end();}
  try { await invalidateConfiguredCatalog(); }
  catch { console.warn('Catálogo persistido. Redis no disponible para invalidar. La proyección anterior conserva su TTL.'); }
console.log(`${EVENTS.length} propuestas académicas disponibles para la demostración.`);
}
run().catch(error=>{console.error(error);process.exit(1);});
