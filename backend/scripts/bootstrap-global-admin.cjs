const { Client } = require('pg');
const email=(process.env.AFORO_ADMIN_EMAIL??'').trim().toLowerCase();
if(!process.env.DATABASE_URL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){
  console.error('Se requiere conexión protegida y un correo AFORO ya verificado.');
  process.exitCode=1;
}else{
  const db=new Client({connectionString:process.env.DATABASE_URL,connectionTimeoutMillis:8000});
  (async()=>{
    await db.connect();
    await db.query('BEGIN');
    await db.query("SELECT pg_advisory_xact_lock(hashtext('aforo:global-administration'))");
    const target=await db.query('SELECT id FROM identity_users WHERE email=$1 AND verified_at IS NOT NULL AND administrative_suspended_at IS NULL FOR UPDATE',[email]);
    if(target.rowCount!==1)throw new Error('ACCOUNT_NOT_VERIFIED');
    const result=await db.query(`INSERT INTO identity_global_administrators(user_id)
      SELECT $1 WHERE NOT EXISTS (SELECT 1 FROM identity_global_administrators)`,[target.rows[0].id]);
    if(result.rowCount!==1)throw new Error('ADMIN_ALREADY_INITIALIZED');
    await db.query("INSERT INTO identity_audit(user_id,action) VALUES ($1,'global_admin_bootstrap')",[target.rows[0].id]);
    await db.query('COMMIT');
    console.log('Administrador Plus inicial habilitado.');
  })().catch(error=>{
    const reason=['ACCOUNT_NOT_VERIFIED','ADMIN_ALREADY_INITIALIZED'].includes(error.message)?error.message:'DATABASE_ERROR';
    console.error('Inicialización rechazada: '+reason);process.exitCode=1;
  })
    .finally(()=>db.end());
}
