const { readFileSync }=require('node:fs');
const { createHash }=require('node:crypto');
const { resolve }=require('node:path');
const { Pool }=require('pg');

const versions=[['001-sprint2-baseline','schema.sql'],['002-identity','migrations/002-identity.sql'],
  ['003-ecosystem','migrations/003-ecosystem.sql'],['004-identity-profile','migrations/004-identity-profile.sql'],
  ['005-organization-member-status','migrations/005-organization-member-status.sql'],['006-identity-avatar','migrations/006-identity-avatar.sql'],
  ['007-organization-revocation','migrations/007-organization-revocation.sql'],
  ['008-organization-contact','migrations/008-organization-contact.sql'],
  ['009-access-assignment-revocation','migrations/009-access-assignment-revocation.sql'],
  ['010-organization-invitations','migrations/010-organization-invitations.sql'],
  ['011-global-administration','migrations/011-global-administration.sql'],
  ['012-administration-controls','migrations/012-administration-controls.sql'],
  ['013-mercado-pago-test','migrations/013-mercado-pago-test.sql']];
async function inspect() {
  const url=new URL(process.env.DATABASE_URL??'');
  if(!['postgres:','postgresql:'].includes(url.protocol))throw new Error('INVALID_URL');
  if(!['localhost','127.0.0.1','[::1]'].includes(url.hostname) && process.env.AFORO_ALLOW_REMOTE_READ!=='1')
    throw new Error('REMOTE_NOT_AUTHORIZED');
  const pool=new Pool({connectionString:url.href,max:1,connectionTimeoutMillis:5000,statement_timeout:5000});
  let client;
  try {
    client=await pool.connect();
    await client.query('BEGIN READ ONLY');
    const {rows:[state]}=await client.query("SELECT current_setting('server_version_num') AS version, to_regclass('aforo_schema_migrations') IS NOT NULL AS ledger");
    const applied=state.ledger ? (await client.query('SELECT version,checksum FROM aforo_schema_migrations')).rows : [];
    const migrations=versions.map(([version,file])=>{
      const sql=readFileSync(resolve(__dirname,'..',file),'utf8').replace(/^\uFEFF/,'').replace(/\r\n/g,'\n');
      const digest=createHash('sha256').update(sql).digest('hex');
      const row=applied.find(item=>item.version===version);
      return {version,status:!row?'pending':row.checksum===digest?'applied':'checksum_mismatch'};
    });
    const {rows:[size]}=await client.query("SELECT count(*)::int AS tables FROM information_schema.tables WHERE table_schema=current_schema()");
    const unknown=applied.filter(row=>!versions.some(([version])=>version===row.version)).length;
    console.log(JSON.stringify({postgresVersion:state.version,migrationLedger:state.ledger,tables:size.tables,migrations,unknownVersions:unknown},null,2));
    if(unknown || migrations.some(m=>m.status==='checksum_mismatch'))process.exitCode=2;
  } finally {
    if(client){await client.query('ROLLBACK').catch(()=>undefined);client.release();}
    await pool.end();
  }
}
inspect().catch(error=>{console.error('No se pudo inspeccionar el esquema. '+(error.code??'Revisa configuración, autorización y red.'));process.exitCode=1;});
