import { configuredCache } from './modules/catalog/infrastructure/redis';
import { spec } from './openapi';
import { Pool } from 'pg';
import { createCore } from './core';
import { readConfig } from './config';
import { httpServer } from './http';
import { LocalMail, ResendMail } from './modules/identity/infrastructure/mail';
import { MercadoPagoOrders } from './modules/payments/infrastructure/mercado-pago-order';

async function main() {
  const config=readConfig();
  const pool=new Pool({
    connectionString:config.databaseUrl,
    max:20,
    connectionTimeoutMillis:5000,
    idleTimeoutMillis:30_000,
    statement_timeout:10_000,
  });
  pool.on('error',()=>console.error('Una conexión PostgreSQL inactiva se cerró.'));
  const cache=configuredCache();
  const account=config.account;
  const mail=account && (account.outbox ? new LocalMail(account.outbox,account.webOrigin)
    : new ResendMail(account.resendKey!,account.sender!,account.webOrigin,account.studioOrigin));
  const mercado=config.mercadoPago;
  const core=createCore(pool,config.secret,config.operatorKey,cache,account && mail ? {secret:account.secret,mail} : undefined,
    mercado?{gateway:new MercadoPagoOrders(mercado),webhookSecret:mercado.webhookSecret}:undefined);
  void cache?.connect().catch(() => console.warn('Conexión de caché cerrada. PostgreSQL sigue disponible.'));
  const requiredTables=['sector_inventory','catalog_studio_events','catalog_media','access_gate_assignments','payment_sandbox_orders',
    ...(account?['identity_users','identity_sessions','identity_email_changes','identity_global_administrators',
      'identity_global_audit','identity_organization_owners','identity_organization_invitations']:[])];
  const readinessQuery={text:'SELECT bool_and(to_regclass(name) IS NOT NULL) AS ready FROM unnest($1::text[]) AS names(name)',
    values:[requiredTables],query_timeout:1500};
  const server=httpServer(core,spec,{...config,ready:async()=>{
    const {rows:[state]}=await pool.query<{ready:boolean}>(readinessQuery);
    if(!state?.ready)throw new Error('Esquema de AFORO incompleto.');
  }});
  let running=false;
  const job=setInterval(async()=>{
    if (running) return;
    running=true;
    try {await core.maintain();} catch {console.error(JSON.stringify({event:'maintenance_pending'}));}
    finally {running=false;}
  },2000);
  const maintenance=setInterval(()=>{void core.pruneIdentity()?.catch(()=>console.warn('Limpieza de Identity pendiente.'));},60_000);
  server.listen(config.port,config.host,4096,()=>console.log('AFORO API Core · '+config.host+':'+config.port));
  const shutdown=()=>{
    clearInterval(job);
    clearInterval(maintenance);
    cache?.close();
    server.close(()=>{void pool.end();});
  };
  process.once('SIGINT',shutdown);
  process.once('SIGTERM',shutdown);
}
void main().catch(error=>{console.error(error.message);process.exit(1);});


