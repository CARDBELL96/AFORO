const {randomUUID}=require('node:crypto');
const {readFileSync}=require('node:fs');
const {Pool}=require('pg');
const {createCore}=require('../dist/core');
const {assertAvailability,assertQuantity}=require('../dist/modules/reservations/domain/rules');
const {httpServer}=require('../dist/http');
const {spec}=require('../dist/openapi');

test('dominio valida cantidad, aforo y cuota',()=>{
  expect(()=>assertQuantity(1.5)).toThrow();
  expect(()=>assertAvailability(10,5,5,0,1)).toThrow('Aforo insuficiente');
  expect(()=>assertAvailability(10,0,0,3,2)).toThrow('Límite');
  expect(()=>assertAvailability(10,2,3,0,4)).not.toThrow();
});

const pg=process.env.DATABASE_URL ? describe : describe.skip;
pg('PostgreSQL real con esquema aislado',()=>{
  const schema='test_'+randomUUID().replaceAll('-','');
  const management=new Pool({connectionString:process.env.DATABASE_URL});
  const pool=new Pool({connectionString:process.env.DATABASE_URL,options:'-c search_path='+schema,max:16});
  const core=createCore(pool,'test-only-sprint2-secret-32-characters','operator-test');
  const input={eventId:'concert',sectorId:'general',quantity:1};
  let server;
  beforeAll(async()=>{
    await management.query('CREATE SCHEMA '+schema);
    await pool.query(readFileSync('schema.sql','utf8').replace(/^\uFEFF/,''));
    await pool.query("INSERT INTO catalog_events VALUES ('concert','concert','Proyecto musical')");
    await pool.query("INSERT INTO catalog_sectors VALUES ('concert','general','General',12500),('concert','vip','Preferente',15000)");
    await pool.query("INSERT INTO sector_inventory(event_id,sector_id,capacity) VALUES ('concert','general',5),('concert','vip',5)");
  });
  afterAll(async()=>{if(server) await new Promise(resolve=>server.close(resolve));await pool.end();await management.end();});
  const reserve=(buyer=randomUUID(),key=randomUUID(),selection=input)=>core.reservations.hold(buyer,key,selection);
  const stock=async()=> (await pool.query("SELECT sold_count,active_holds_count FROM sector_inventory WHERE event_id='concert' AND sector_id='general'")).rows[0];
  test('reserva, TTL y repetición concurrente de la misma clave',async()=>{
    const buyer=randomUUID(),key=randomUUID();
    const holds=await Promise.all([reserve(buyer,key),reserve(buyer,key)]);
    expect(holds[0].id).toBe(holds[1].id);
    expect(Math.abs((holds[0].expiresAt-Date.now())/1000-600)).toBeLessThan(3);
    expect((await stock()).active_holds_count).toBe(1);
    await expect(reserve(buyer,key,{...input,quantity:2})).rejects.toMatchObject({code:'IDEMPOTENCY_CONFLICT'});
  });
  test('reservas simultáneas no superan aforo y liberan al expirar',async()=>{
    const results=await Promise.allSettled(Array.from({length:30},()=>reserve()));
    expect(results.filter(r=>r.status==='fulfilled')).toHaveLength(4);
    expect(results.filter(r=>r.status==='rejected').every(r=>r.reason.code==='SECTOR_CAPACITY_EXCEEDED')).toBe(true);
    expect((await stock()).active_holds_count).toBe(5);
    await pool.query("UPDATE reservations SET expires_at=statement_timestamp()-interval '1 second'");
    expect(await core.reservations.expire()).toBe(5);
    expect(await core.reservations.expire()).toBe(0);
    expect((await stock()).active_holds_count).toBe(0);
  });
  test('cuota por comprador entre sectores concurrentes',async()=>{
    const buyer=randomUUID();
    const results=await Promise.allSettled([reserve(buyer,randomUUID(),{...input,quantity:3}),reserve(buyer,randomUUID(),{...input,sectorId:'vip',quantity:3})]);
    expect(results.filter(x=>x.status==='fulfilled')).toHaveLength(1);
    expect(results.find(x=>x.status==='rejected').reason.code).toBe('QUOTA_EXCEEDED');
    await pool.query("UPDATE reservations SET expires_at=statement_timestamp()-interval '1 second' WHERE status='PENDING_PAYMENT'");
    await core.maintain();
  });
  test('pago vencido libera y no emite',async()=>{
    const buyer=randomUUID(),hold=await reserve(buyer);
    await pool.query("UPDATE reservations SET expires_at=statement_timestamp()-interval '1 second' WHERE id=$1",[hold.id]);
    await expect(core.approve(buyer,randomUUID(),hold.id,'card')).rejects.toMatchObject({code:'RESERVATION_EXPIRED'});
    expect((await stock()).active_holds_count).toBe(0);
  });
  test('pago idempotente, emisión individual, firma e ingreso exclusivo',async()=>{
    const buyer=randomUUID(),hold=await reserve(buyer,randomUUID(),{...input,quantity:2}),key=randomUUID();
    const options=[buyer,key,hold.id,'yape'];
    const [first,replay]=await Promise.all([core.approve(...options),core.approve(...options)]);
    expect(first).toEqual(replay);
    expect(first.tickets).toHaveLength(2);
    expect(first.order.totalCents).toBe(25000);
    expect(await stock()).toEqual({sold_count:2,active_holds_count:0});
    await expect(core.approve(buyer,key,hold.id,'plin')).rejects.toMatchObject({code:'IDEMPOTENCY_CONFLICT'});
    const [payload,signature]=first.tickets[0].token.split('.');
    const altered=(signature[0]==='A'?'B':'A')+signature.slice(1);
    await expect(core.access.scan(payload+'.'+altered,randomUUID())).rejects.toMatchObject({code:'INVALID_TICKET'});
    const attempt=randomUUID();
    const admissions=await Promise.all([core.access.scan(first.tickets[0].token,attempt),core.access.scan(first.tickets[0].token,randomUUID())]);
    expect(admissions.filter(a=>a.admitted)).toHaveLength(1);
    expect(await core.access.scan(first.tickets[0].token,attempt)).toEqual(admissions[0]);
    expect((await pool.query('SELECT count(*)::int AS n FROM outbox_events WHERE processed_at IS NOT NULL')).rows[0].n).toBe(1);
    expect((await pool.query('SELECT count(*)::int AS n FROM access_admissions')).rows[0].n).toBe(1);
  });
  test('REST, Swagger, validación y autorización',async()=>{
    server=httpServer(core,spec);
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const url='http://127.0.0.1:'+server.address().port;
    const get=p=>fetch(url+p);
    const post=(p,data,headers={})=>fetch(url+'/api/v1'+p,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
    expect((await (await get('/openapi.json')).json()).openapi).toBe('3.0.3');
    expect(await (await get('/docs')).text()).toContain('SwaggerUIBundle');
    expect((await get('/docs/swagger-ui.css')).ok).toBe(true);
    expect((await (await get('/api/v1/catalog/events')).json())[0].sectors).toHaveLength(2);
    expect((await post('/reservations/hold',input)).status).toBe(401);
    const {token}=await(await post('/identity/demo-session',{role:'FAN'})).json();
    const auth={Authorization:'Bearer '+token,'Idempotency-Key':randomUUID()};
    expect((await post('/access/validate-entry',{},auth)).status).toBe(403);
    expect((await post('/reservations/hold',{...input,quantity:8},auth)).status).toBe(400);
    expect((await post('/identity/demo-session',{role:'GATE_OPERATOR',operatorKey:'bad'})).status).toBe(403);
    const {token:operator}=await(await post('/identity/demo-session',{role:'GATE_OPERATOR',operatorKey:'operator-test'})).json();
    const hold=await(await post('/reservations/hold',input,auth)).json();
    const paid=await(await post('/payments/demo',{reservationId:hold.id,method:'card'},auth)).json();
    const response=await post('/access/validate-entry',{token:paid.tickets[0].token,attemptId:randomUUID()},{Authorization:'Bearer '+operator});
    expect(await response.json()).toMatchObject({admitted:true});
  });
});
