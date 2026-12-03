const {randomUUID}=require('node:crypto');
const { CachedCatalog }=require('../dist/modules/catalog/application/cache-aside');
const { RedisCatalogCache }=require('../dist/modules/catalog/infrastructure/redis');
const { Pool }=require('pg');
const { createCore }=require('../dist/core');
const { readFileSync }=require('node:fs');

const events=[{id:'demo',slug:'demo',title:'Evento',sectors:[{id:'general',name:'General',priceCents:100}]}];

test('Cache-Aside: acierto, contenido inválido y caída del puerto',async()=>{
  const read=jest.fn().mockResolvedValueOnce(JSON.stringify(events)).mockResolvedValueOnce('invalidated:1')
    .mockRejectedValueOnce(new Error('offline'));
  const source=jest.fn().mockResolvedValue(events);
  const store={read,putIfUnchanged:jest.fn().mockRejectedValue(new Error('offline'))};
  const catalog=new CachedCatalog({events:source},store);
  await expect(catalog.events()).resolves.toEqual(events);
  expect(source).not.toHaveBeenCalled();
  await expect(catalog.events()).resolves.toEqual(events);
  await expect(catalog.events()).resolves.toEqual(events);
  expect(store.putIfUnchanged).toHaveBeenCalledWith('invalidated:1',JSON.stringify(events));
  expect(catalog.metrics()).toMatchObject({hits:1,misses:2,readFailures:1,writeFailures:1,sourceLoads:2});
});

test('varios fallos de caché simultáneos comparten una consulta PostgreSQL',async()=>{
  const source=jest.fn().mockResolvedValue(events);
  const catalog=new CachedCatalog({events:source},{read:async()=>null,putIfUnchanged:async()=>{}});
  await expect(Promise.all([catalog.events(),catalog.events(),catalog.events()])).resolves.toEqual([events,events,events]);
  expect(source).toHaveBeenCalledTimes(1);
  expect(catalog.metrics()).toMatchObject({misses:3,coalesced:2,sourceLoads:1});
});

const redis=process.env.REDIS_URL ? test : test.skip;
redis('Redis real aplica TTL, invalida y evita repoblar con una lectura anterior',async()=>{
  const cache=new RedisCatalogCache(process.env.REDIS_URL,'aforo:test:'+randomUUID(),1);
  try {
    await cache.connect();
    expect(await cache.read()).toBeNull();
    await cache.invalidate();
    const marker=await cache.read();
    expect(marker).toMatch(/^invalidated:/);
    await cache.putIfUnchanged(null,JSON.stringify(events));
    expect(await cache.read()).toBe(marker);
    await cache.putIfUnchanged(marker,JSON.stringify(events));
    expect(JSON.parse(await cache.read())).toEqual(events);
    await new Promise(resolve=>setTimeout(resolve,1200));
    expect(await cache.read()).toBeNull();
    const catalog=new CachedCatalog({events:async()=>events},cache);
    cache.close();
    await expect(catalog.events()).resolves.toEqual(events);
    expect(catalog.metrics().readFailures).toBe(1);
    await cache.connect();
    await catalog.events();
    await catalog.events();
    expect(catalog.metrics().hits).toBe(1);
  } finally {cache.close();}
});

const integration=process.env.REDIS_URL && process.env.DATABASE_URL ? test : test.skip;
integration('PostgreSQL autoriza con precio vigente y mantiene la compra con Redis desconectado',async()=>{
  const id='test_'+randomUUID().replaceAll('-','');
  const admin=new Pool({connectionString:process.env.DATABASE_URL});
  const pool=new Pool({connectionString:process.env.DATABASE_URL,options:'-c search_path='+id});
  const cache=new RedisCatalogCache(process.env.REDIS_URL,'aforo:test:'+id,30);
  try {
    await admin.query('CREATE SCHEMA '+id);
    await pool.query(readFileSync('schema.sql','utf8').replace(/^\uFEFF/,''));
    await pool.query(readFileSync('migrations/013-mercado-pago-test.sql','utf8'));
    await pool.query("INSERT INTO catalog_events VALUES ('test','test','Evento')");
    await pool.query("INSERT INTO catalog_sectors VALUES ('test','general','General',100)");
    await pool.query("INSERT INTO sector_inventory(event_id,sector_id,capacity) VALUES ('test','general',1)");
    await cache.connect();
    const core=createCore(pool,'test-only-32-bytes-cache-experiment','operator',cache);
    expect((await core.catalog.events())[0].sectors[0].priceCents).toBe(100);
    await pool.query('UPDATE catalog_sectors SET price_cents=200');
    expect((await core.catalog.events())[0].sectors[0].priceCents).toBe(100);
    const buyer=randomUUID(),selection={eventId:'test',sectorId:'general',quantity:1};
    const hold=await core.reservations.hold(buyer,randomUUID(),selection);
    expect(hold.unitCents).toBe(200);
    await expect(core.reservations.hold(randomUUID(),randomUUID(),selection)).rejects.toMatchObject({code:'SECTOR_CAPACITY_EXCEEDED'});
    await cache.invalidate();
    expect((await core.catalog.events())[0].sectors[0].priceCents).toBe(200);
    cache.close();
    expect((await core.catalog.events())[0].sectors[0].priceCents).toBe(200);
    const payment=await core.approve(buyer,randomUUID(),hold.id,'card');
    expect(payment.order.totalCents).toBe(200);
    expect(await core.access.scan(payment.tickets[0].token,randomUUID())).toMatchObject({admitted:true});
  } finally {cache.close();await pool.end();await admin.end();}
});
