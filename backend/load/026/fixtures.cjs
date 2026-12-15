const { Pool }=require('pg');
const { randomUUID, randomBytes, createHmac }=require('node:crypto');
const { mkdir, writeFile }=require('node:fs/promises');
const { resolve }=require('node:path');
const { AccountCrypto }=require('../../dist/modules/identity/infrastructure/crypto');
const nextPhase=process.argv[2]==='027';
const lab=`postgresql://aforo_lab:fixture026@127.0.0.1:${nextPhase?57726:57626}/aforo_national_test`;
const identityKey='lab-fixture-026-identity-only-local-0003';
const password='AFORO local fixture 026!';
const pool=new Pool({connectionString:lab,connectionTimeoutMillis:3000,max:1});
async function main(){
  const output=resolve(nextPhase?'test-results/027-fixtures':'test-results/026-fixtures');
  await mkdir(output,{recursive:true});
  const db=await pool.connect();
  try{
    await db.query('BEGIN');
    const {rows:[{count}]}=await db.query('SELECT count(*)::int AS count FROM catalog_studio_events WHERE published_event_id IS NOT NULL');
    if(count!==200) throw new Error('El catálogo nacional debe contener 200 publicaciones.');
    const hash=await new AccountCrypto(identityKey).hash(password);
    const buyers=Array.from({length:5000},(_,index)=>({id:randomUUID(),email:`buyer-026-${index}@aforo.example`,token:randomBytes(32).toString('base64url')}));
    const organizer={id:randomUUID(),email:'organizer-026@aforo.example',token:randomBytes(32).toString('base64url')};
    const operator={id:randomUUID(),email:'operator-026@aforo.example',token:randomBytes(32).toString('base64url')};
    const people=[...buyers,organizer,operator];
    const {rows}=await db.query(`INSERT INTO identity_users(id,email,display_name,password_hash,verified_at)
      SELECT id,email,split_part(email,'@',1),$2,now() FROM jsonb_to_recordset($1) AS f(id uuid,email text)
      ON CONFLICT(email) DO UPDATE SET display_name=EXCLUDED.display_name RETURNING id,email`,[JSON.stringify(people),hash]);
    const ids=new Map(rows.map(row=>[row.email,row.id]));
    const sessions=people.map(person=>({id:ids.get(person.email),digest:createHmac('sha256',identityKey).update('session:'+person.token).digest('hex')}));
    await db.query(`INSERT INTO identity_sessions(digest,user_id,expires_at)
      SELECT digest,id,now()+interval '24 hours' FROM jsonb_to_recordset($1) AS f(id uuid,digest text)`,[JSON.stringify(sessions)]);
    const {rows:[event]}=await db.query(`SELECT e.id,e.organization_id,c.id AS event_id,s.id AS sector
      FROM catalog_studio_events e JOIN catalog_events c ON c.id=e.published_event_id JOIN catalog_sectors s ON s.event_id=c.id
      JOIN sector_inventory i ON i.event_id=c.id AND i.sector_id=s.id WHERE i.capacity>0 ORDER BY e.id LIMIT 1`);
    await db.query(`INSERT INTO identity_memberships(organization_id,user_id,role) VALUES ($1,$2,'ORGANIZER'),($1,$3,'GATE_OPERATOR') ON CONFLICT DO NOTHING`,
      [event.organization_id,ids.get(organizer.email),ids.get(operator.email)]);
    await db.query(`INSERT INTO access_gate_assignments(id,organization_id,user_id,studio_event_id,gate,sector_id)
      VALUES ($1,$2,$3,$4,'Puerta 026',$5) ON CONFLICT DO NOTHING`,[randomUUID(),event.organization_id,ids.get(operator.email),event.id,event.sector]);
    await db.query('COMMIT');
    await writeFile(resolve(output,'users.json'),JSON.stringify({buyers,organizer,operator,password,event}));
    console.log(JSON.stringify({catalog:count,buyers:buyers.length,operators:1,organizers:1}));
  }catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}
}
main().catch(error=>{console.error(error.code??error.message);process.exitCode=1;}).finally(()=>pool.end());
