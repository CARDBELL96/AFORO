import { configuredCache } from './modules/catalog/infrastructure/redis';
import { spec } from './openapi';
import { Pool } from 'pg';
import { createCore } from './core';
import { readConfig } from './config';
import { httpServer } from './http';

async function main() {
  const config=readConfig();
  const pool=new Pool({connectionString:config.databaseUrl,max:20,connectionTimeoutMillis:5000});
  pool.on('error',()=>console.error('Una conexión PostgreSQL inactiva se cerró.'));
  const cache=configuredCache();
  const core=createCore(pool,config.secret,config.operatorKey,cache);
  void cache?.connect().catch(() => console.warn('Conexión de caché cerrada. PostgreSQL sigue disponible.'));
  const readinessQuery={text:'SELECT 1 FROM sector_inventory LIMIT 1',query_timeout:1500};
  const server=httpServer(core,spec,{...config,ready:async()=>{await pool.query(readinessQuery);}});
  let running=false;
  const job=setInterval(async()=>{
    if (running) return;
    running=true;
    try {await core.maintain();} catch(error) {console.error('Mantenimiento pendiente',error);}
    finally {running=false;}
  },2000);
  server.listen(config.port,config.host,4096,()=>console.log('AFORO API Core · '+config.host+':'+config.port));
  const shutdown=()=>{
    clearInterval(job);
    cache?.close();
    server.close(()=>{void pool.end();});
  };
  process.once('SIGINT',shutdown);
  process.once('SIGTERM',shutdown);
}
void main().catch(error=>{console.error(error.message);process.exit(1);});


