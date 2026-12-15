const {readConfig}=require('../dist/config');
const {httpServer}=require('../dist/http');
const {spec}=require('../dist/openapi');
const {Pool}=require('pg');
const {randomUUID}=require('node:crypto');
const {migrate,seed}=require('../dist/db/deploy');

const local={DATABASE_URL:'postgresql://localhost/aforo',AFORO_JWT_SECRET:'x'.repeat(32)};
const origins=new Set(['https://web.example.test']);
test('perfil local y Railway validan puertos, secretos y orígenes',()=>{
  expect(readConfig(local)).toMatchObject({port:4310,host:'127.0.0.1'});
  const cloud={...local,NODE_ENV:'production',PORT:'8080',AFORO_OPERATOR_KEY:'y'.repeat(32),
    AFORO_CORS_ORIGINS:'https://web.example.test',RAILWAY_PUBLIC_DOMAIN:'api.example.test'};
  expect(readConfig(cloud)).toMatchObject({port:8080,host:'0.0.0.0',
    origins:new Set(['https://web.example.test','https://api.example.test'])});
  expect(()=>readConfig({...cloud,PORT:'2e3'})).toThrow('PORT');
  expect(()=>readConfig({...cloud,REDIS_URL:'http://example.test'})).toThrow('REDIS_URL');
  expect(()=>readConfig({...cloud,AFORO_CORS_ORIGINS:'*'})).toThrow('orígenes');
  expect(()=>readConfig({...cloud,AFORO_OPERATOR_KEY:local.AFORO_JWT_SECRET})).toThrow('AFORO_OPERATOR_KEY');
});

const sandboxProfile={
  ...local, NODE_ENV:'production', AFORO_IDENTITY_ENABLED:'1',
  AFORO_IDENTITY_SECRET:'i'.repeat(32), AFORO_WEB_ORIGIN:'https://web.example.test',
  AFORO_CORS_ORIGINS:'https://web.example.test,https://studio.example.test',
  AFORO_STUDIO_ORIGIN:'https://studio.example.test', RESEND_API_KEY:'re_fixture',
  AFORO_MAIL_FROM:'AFORO <mail@example.test>', AFORO_MERCADO_PAGO_TEST:'1',
  MERCADO_PAGO_TEST_ACCESS_TOKEN:'TEST-'+'x'.repeat(20), MERCADO_PAGO_TEST_SELLER_ID:'123456',
  MERCADO_PAGO_WEBHOOK_SECRET:'sig-fixture-signature',
};

test('el entorno cloud habilita Sandbox solo con las variables válidas',()=>{
  expect(readConfig(sandboxProfile).mercadoPago).toMatchObject({
    sellerId:'123456',webOrigin:'https://web.example.test',
  });
  expect(readConfig({...sandboxProfile,AFORO_MERCADO_PAGO_TEST:'0'}).mercadoPago).toBeUndefined();
});

test.each([
  ['AFORO_MERCADO_PAGO_TEST','live','AFORO_MERCADO_PAGO_TEST'],
  ['MERCADO_PAGO_TEST_ACCESS_TOKEN','otro','Mercado Pago'],
  ['MERCADO_PAGO_TEST_SELLER_ID','abc','Mercado Pago'],
  ['MERCADO_PAGO_WEBHOOK_SECRET','corto','Mercado Pago'],
  ['AFORO_ALLOW_UNVERIFIED_BUYERS','true','AFORO_ALLOW_UNVERIFIED_BUYERS'],
  ['AFORO_WEB_ORIGIN','https://unlisted.example.test','Autoriza AFORO_WEB_ORIGIN'],
  ['AFORO_STUDIO_ORIGIN','https://unlisted.example.test','Autoriza AFORO_STUDIO_ORIGIN'],
  ['AFORO_MAIL_OUTBOX','fixture.jsonl','Configura Resend'],
  ['AFORO_HOST','127.0.0.1','AFORO_HOST'],
])('rechaza la configuración inválida de %s', (key,value,message)=>{
  expect(()=>readConfig({...sandboxProfile,[key]:value})).toThrow(message);
});

test('preflight, TLS del edge y disponibilidad sin Redis',async()=>{
  const ready=jest.fn().mockResolvedValueOnce().mockRejectedValueOnce(new Error('Postgres desconectado'));
  const server=httpServer({},spec,{origins,production:true,ready});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  try {
    const allowed=await fetch(url+'/api/v1/reservations/hold',{method:'OPTIONS',headers:{Origin:'https://web.example.test'}});
    expect(allowed.status).toBe(204);
    expect(allowed.headers.get('access-control-allow-origin')).toBe('https://web.example.test');
    expect(allowed.headers.get('access-control-allow-headers')).toContain('Idempotency-Key');
    expect((await fetch(url+'/api/v1/reservations/hold',{method:'OPTIONS',headers:{Origin:'https://other.example.test'}})).status).toBe(403);
    const healthy=await fetch(url+'/health',{headers:{'X-Forwarded-Proto':'https'}});
    expect(healthy.status).toBe(200);
    expect(healthy.headers.get('strict-transport-security')).toContain('31536000');
    expect((await fetch(url+'/health')).status).toBe(503);
    expect((await (await fetch(url+'/openapi.json')).json()).paths['/health'].get.responses[503]).toBeDefined();
  } finally {await new Promise(resolve=>server.close(resolve));}
});

const integration=process.env.DATABASE_URL?test:test.skip;
integration('migración concurrente y seed repetido preservan catálogo y ventas',async()=>{
  const name='test_'+randomUUID().replaceAll('-','');
  const admin=new Pool({connectionString:process.env.DATABASE_URL});
  const pool=new Pool({connectionString:process.env.DATABASE_URL,options:'-c search_path='+name});
  const catalog=[{id:'show',slug:'show',title:'Evento',sectors:[{id:'general',name:'General',priceCents:100,capacity:10}]}];
  try {
    await admin.query('CREATE SCHEMA '+name);
    expect((await Promise.all([migrate(pool),migrate(pool)])).sort()).toEqual([false,true]);
    await seed(pool,catalog);
    await pool.query("UPDATE sector_inventory SET sold_count=3");
    await pool.query("UPDATE catalog_sectors SET price_cents=150");
    await seed(pool,catalog);
    expect(await migrate(pool)).toBe(false);
    expect((await pool.query('SELECT sold_count FROM sector_inventory')).rows[0].sold_count).toBe(3);
    expect((await pool.query('SELECT price_cents FROM catalog_sectors')).rows[0].price_cents).toBe(150);
    expect((await pool.query('SELECT version FROM aforo_schema_migrations ORDER BY version')).rows)
      .toEqual([{version:'001-sprint2-baseline'},{version:'002-identity'},{version:'003-ecosystem'},
        {version:'004-identity-profile'},{version:'005-organization-member-status'},{version:'006-identity-avatar'},
        {version:'007-organization-revocation'},{version:'008-organization-contact'},{version:'009-access-assignment-revocation'},
        {version:'010-organization-invitations'},{version:'011-global-administration'},{version:'012-administration-controls'},
        {version:'013-mercado-pago-test'},{version:'014-admin-accounts-and-password-rotation'},{version:'015-lifecycle-and-admin-management'},{version:'016-buyer-profile'},
        {version:'017-identity-staff-profile'}]);
  } finally {await pool.end();await admin.end();}
});
