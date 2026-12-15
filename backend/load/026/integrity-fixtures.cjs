const {Pool}=require('pg');
const {randomUUID}=require('node:crypto');
const {writeFile}=require('node:fs/promises');
const pool=new Pool({connectionString:'postgresql://aforo_lab:fixture026@127.0.0.1:57626/aforo_national_test'});
const scaled=process.argv[2]==='scaled';
async function main() {
  const db=await pool.connect();
  const ids={};
  try {
    await db.query('BEGIN');
    for(const [name,capacity] of Object.entries({hundred:100,last:1,pay:4,sameqr:4,different:1000,expiry:1})){
      const id='load-026-'+randomUUID();
      ids[name]=id;
      await db.query('INSERT INTO catalog_events(id,slug,title) VALUES($1,$1,$2)',[id,'Laboratorio 026 · '+name+(scaled?' · C':'')]);
      await db.query("INSERT INTO catalog_sectors VALUES($1,'general','General',100)",[id]);
      await db.query("INSERT INTO sector_inventory(event_id,sector_id,capacity) VALUES($1,'general',$2)",[id,capacity]);
    }
    await db.query('COMMIT');
    await writeFile(scaled?'test-results/026-fixtures/events-scaled.json':'test-results/026-fixtures/events.json',JSON.stringify(ids));
  } catch(error) {await db.query('ROLLBACK');throw error;}
  finally {db.release();}
}
main().catch(error=>{console.error(error.code??error.message);process.exitCode=1;}).finally(()=>pool.end());
