const {randomUUID}=require('node:crypto');
const {Pool}=require('pg');
const {createCore}=require('../dist/core');
const {migrate}=require('../dist/db/deploy');
const {httpServer}=require('../dist/http');
const {spec}=require('../dist/openapi');
const {renderMail,ResendMail}=require('../dist/modules/identity/infrastructure/mail');
const {readConfig}=require('../dist/config');

test('el arranque requerido falla con configuración incompleta y una API sin Identity responde 503',async()=>{
  const env={DATABASE_URL:'postgresql://local/aforo',AFORO_JWT_SECRET:'x'.repeat(32),AFORO_IDENTITY_ENABLED:'1'};
  expect(()=>readConfig(env)).toThrow('AFORO_IDENTITY_SECRET');
  const baseEnv={DATABASE_URL:'postgresql://local/aforo',AFORO_JWT_SECRET:'x'.repeat(32)};
  expect(readConfig(baseEnv).allowUnverifiedBuyers).toBe(false);
  expect(readConfig({...baseEnv,AFORO_ALLOW_UNVERIFIED_BUYERS:'0'}).allowUnverifiedBuyers).toBe(false);
  expect(readConfig({...baseEnv,AFORO_ALLOW_UNVERIFIED_BUYERS:'1'}).allowUnverifiedBuyers).toBe(true);
  expect(()=>readConfig({...baseEnv,AFORO_ALLOW_UNVERIFIED_BUYERS:'true'})).toThrow('AFORO_ALLOW_UNVERIFIED_BUYERS');
  const server=httpServer({},spec);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  try {
    const url='http://127.0.0.1:'+server.address().port+'/api/v1/identity/register';
    const result=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
    expect(result.status).toBe(503);
    expect((await result.json()).error.code).toBe('IDENTITY_UNAVAILABLE');
    expect(spec.paths['/api/v1/identity/register'].post.responses[503]).toBeDefined();
  } finally {await new Promise(resolve=>server.close(resolve));}
});

test('modo académico temporal habilita solo a compradores (FAN) sin verificar y bloquea privilegios',async()=>{
  const unverifiedFan={id:randomUUID(),email:'buyer@example.test',name:'Buyer',role:'FAN',verified:false};
  const unverifiedOp={id:randomUUID(),email:'op@example.test',name:'Op',role:'GATE_OPERATOR',verified:false};
  const fanToken='A'.repeat(43);
  const opToken='B'.repeat(43);
  const fakeCore={
    accounts:{current:async t=>t===fanToken?unverifiedFan:unverifiedOp},
    organizations:{},
    studio:{},
    gates:{},
    reservations:{quote:async()=>({unitCents:5000})},
    wallet:async()=>[],
    access:{scan:async()=>({admitted:true})},
  };
  const strictServer=httpServer(fakeCore,spec,{allowUnverifiedBuyers:false});
  const academicServer=httpServer(fakeCore,spec,{allowUnverifiedBuyers:true});
  await Promise.all([
    new Promise(r=>strictServer.listen(0,'127.0.0.1',r)),
    new Promise(r=>academicServer.listen(0,'127.0.0.1',r)),
  ]);
  try {
    const sBase='http://127.0.0.1:'+strictServer.address().port+'/api/v1';
    const aBase='http://127.0.0.1:'+academicServer.address().port+'/api/v1';
    const post=(b,p,t,body)=>fetch(b+p,{method:'POST',headers:{'Content-Type':'application/json',cookie:'aforo_session='+t},body:JSON.stringify(body)});
    const get=(b,p,t)=>fetch(b+p,{headers:{cookie:'aforo_session='+t}});
    // Por defecto (deshabilitado), un comprador sin verificar es rechazado
    expect((await post(sBase,'/reservations/quote',fanToken,{eventId:'e1',sectorId:'s1',quantity:1})).status).toBe(403);
    expect((await get(sBase,'/tickets/mine',fanToken)).status).toBe(403);
    // En modo académico temporal, el comprador FAN sin verificar puede cotizar y consultar Wallet
    expect((await post(aBase,'/reservations/quote',fanToken,{eventId:'e1',sectorId:'s1',quantity:1})).status).toBe(200);
    expect((await get(aBase,'/tickets/mine',fanToken)).status).toBe(200);
    // Pero nunca obtiene privilegios de Studio, Access ni Administrador Plus
    expect((await get(aBase,'/studio/organizations',fanToken)).status).toBe(403);
    expect((await get(aBase,'/gate/assignments',fanToken)).status).toBe(403);
    expect((await post(aBase,'/access/validate-entry',opToken,{token:'t'.repeat(20),attemptId:randomUUID()})).status).toBe(403);
  } finally {
    await Promise.all([
      new Promise(r=>strictServer.close(r)),
      new Promise(r=>academicServer.close(r)),
    ]);
  }
});

test('el adaptador Resend construye correo HTML y texto sin realizar llamadas externas',async()=>{
  const fake=jest.spyOn(global,'fetch').mockResolvedValue({ok:true});
  try {
    const origin='https://web.example.test';
    const sender='AFORO <testing@example.test>';
    const email='fan@example.test';
    const mail=new ResendMail('mock-api-key',sender,origin);
    const otp=renderMail('verify','123456',origin);
    expect(otp.html).toContain('123456');
    expect(otp.text).toContain('123456');
    await mail.send(email,'reset','test-only-token');
    const [url,request]=fake.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect(request.method).toBe('POST');
    const body=JSON.parse(request.body);
    expect(body).toMatchObject({from:sender,to:[email]});
    expect(body.html).toContain(origin+'/cuenta/restablecer#token=test-only-token');
    expect(body.text).toContain(origin+'/cuenta/restablecer#token=test-only-token');
    fake.mockResolvedValueOnce({ok:false});
    await expect(mail.send(email,'verify','123456')).rejects.toThrow('Correo no aceptado');
  } finally {fake.mockRestore();}
});

const integration=process.env.DATABASE_URL?describe:describe.skip;
integration('Identity y Wallet sobre PostgreSQL',()=>{
  const schema='identity_'+randomUUID().replaceAll('-','');
  const admin=new Pool({connectionString:process.env.DATABASE_URL});
  const pool=new Pool({connectionString:process.env.DATABASE_URL,options:'-c search_path='+schema});
  const messages=[];
  const core=createCore(pool,'x'.repeat(32),'operador',undefined,{
    secret:'y'.repeat(32),mail:{async send(email,purpose,value){messages.push({email,purpose,value});}},
  });
  const server=httpServer(core,spec,{demoAuth:false,origins:new Set(['https://web.example.test'])});
  const password='un-password-largo-008';
  const credentials={email:'fan@example.test',password};
  let base;
  let cookie;
  let resetToken;
  const readCookie=response=>response.headers.get('set-cookie')?.split(';')[0];
  const latest=(email,purpose)=>messages.findLast(message=>message.email===email&&message.purpose===purpose)?.value;

  beforeAll(async()=>{
    await admin.query('CREATE SCHEMA '+schema);
    await migrate(pool);
    await pool.query("INSERT INTO catalog_events VALUES ('concert','concert','Concierto académico')");
    await pool.query("INSERT INTO catalog_sectors VALUES ('concert','general','General',12000)");
    await pool.query("INSERT INTO sector_inventory(event_id,sector_id,capacity) VALUES ('concert','general',2)");
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    base='http://127.0.0.1:'+server.address().port+'/api/v1';
  });
  afterAll(async()=>{
    if(server.listening)await new Promise(resolve=>server.close(resolve));
    await pool.end();
    await admin.end();
  });

  async function call(path,input,session,key){
    const headers={};
    if(session)headers.cookie=session;
    if(key)headers['Idempotency-Key']=key;
    if(input!==undefined)headers['Content-Type']='application/json';
    return fetch(base+path,{method:input===undefined?'GET':'POST',headers,
      body:input===undefined?undefined:JSON.stringify(input)});
  }
  const id=(route,input,session)=>call('/identity/'+route,input,session);

  test('registro concurrente de un correo conserva una sola cuenta',async()=>{
    const email='concurrent@example.test';
    const results=await Promise.all(Array.from({length:3},()=>
      core.accounts.register(email,'Cuenta de prueba',password)));
    expect(results.every(result=>JSON.stringify(result)===JSON.stringify(results[0]))).toBe(true);
    const {rows:[row]}=await pool.query('SELECT count(*)::integer AS count FROM identity_users WHERE email=$1',[email]);
    expect(row.count).toBe(1);
    expect(messages.filter(message=>message.email===email && message.purpose==='verify')).toHaveLength(1);
    messages.splice(messages.findIndex(message=>message.email===email),1);
  });

  test('registro genérico, Argon2id, sesión y rol FAN sin escalamiento',async()=>{
    const registered=await id('register',{...credentials,email:'FAN@EXAMPLE.TEST',name:'Ana',role:'GATE_OPERATOR'});
    expect(registered.status).toBe(202);
    const duplicate=await id('register',{...credentials,name:'Otra'});
    expect(await duplicate.json()).toEqual(await registered.json());
    expect(messages).toHaveLength(1);
    expect(latest(credentials.email,'verify')).toMatch(/^\d{6}$/);
    const [row]=(await pool.query('SELECT password_hash,role FROM identity_users')).rows;
    expect(row.password_hash).toMatch(/^\$argon2id\$/);
    expect(row.role).toBe('FAN');
    expect((await id('demo-session',{role:'FAN'})).status).toBe(404);
    expect((await id('profile')).status).toBe(401);
    expect((await id('login',{...credentials,password:'incorrecta'})).status).toBe(401);
    const unknown=await id('login',{...credentials,email:'unknown@example.test'});
    expect((await unknown.json()).error.code).toBe('INVALID_CREDENTIALS');
    const login=await id('login',credentials);
    expect(login.headers.get('set-cookie')).toMatch(/HttpOnly; SameSite=Lax/);
    cookie=readCookie(login);
    expect(await login.json()).toMatchObject({verified:false,role:'FAN',name:'Ana'});
    expect((await call('/reservations/quote',{eventId:'concert',sectorId:'general',quantity:1})).status).toBe(401);
    expect((await call('/reservations/quote',{eventId:'concert',sectorId:'general',quantity:1},cookie)).status).toBe(403);
    const reserve=await call('/reservations/hold',{eventId:'concert',sectorId:'general',quantity:1},cookie,randomUUID());
    expect(reserve.status).toBe(403);
    expect((await reserve.json()).error.code).toBe('EMAIL_NOT_VERIFIED');
    expect((await call('/access/validate-entry',{token:'unused',attemptId:randomUUID()},cookie)).status).toBe(403);
  });

  test('OTP cuenta cinco intentos, impide el reenvío inmediato e invalida al rotar',async()=>{
    const first=latest(credentials.email,'verify');
    expect((await id('verify-email',{email:credentials.email,code:first})).status).toBe(401);
    expect((await id('verify-email',{email:'other@example.test',code:first},cookie)).status).toBe(403);
    expect((await id('resend-verification',{email:credentials.email})).status).toBe(202);
    expect(messages).toHaveLength(1);
    for(let attempt=0;attempt<5;attempt++)
      expect((await id('verify-email',{email:credentials.email,code:first==='000000'?'111111':'000000'},cookie)).status).toBe(400);
    expect((await id('verify-email',{email:credentials.email,code:first},cookie)).status).toBe(400);
    await pool.query("UPDATE identity_challenges SET issued_at=now()-interval '61 seconds'");
    await id('resend-verification',{email:credentials.email});
    expect(messages).toHaveLength(2);
    const second=latest(credentials.email,'verify');
    await pool.query("UPDATE identity_challenges SET expires_at=now()-interval '1 second',issued_at=now()-interval '61 seconds'");
    expect((await id('verify-email',{email:credentials.email,code:second},cookie)).status).toBe(400);
    await id('resend-verification',{email:credentials.email});
    expect((await id('verify-email',{email:credentials.email,code:latest(credentials.email,'verify')},cookie)).status).toBe(200);
    expect((await (await id('profile',undefined,cookie)).json()).verified).toBe(true);
  });

  test('cotización solo lectura, precio esperado y repetición segura sin reservar cupos extra',async()=>{
    const selection={eventId:'concert',sectorId:'general',quantity:2};
    const stats=async()=>(await pool.query("SELECT active_holds_count,sold_count FROM sector_inventory WHERE event_id='concert'")).rows[0];
    expect(await (await call('/reservations/quote',selection,cookie)).json()).toEqual({unitCents:12000});
    expect(await stats()).toEqual({active_holds_count:0,sold_count:0});
    const mismatch=await call('/reservations/hold',{...selection,expectedUnitCents:9000},cookie,randomUUID());
    expect(mismatch.status).toBe(409);
    expect((await mismatch.json()).error.code).toBe('PRICE_CHANGED');
    expect(await stats()).toEqual({active_holds_count:0,sold_count:0});
    const key=randomUUID();
    const request={...selection,expectedUnitCents:12000};
    const holds=await Promise.all([1,2].map(async()=> (await call('/reservations/hold',request,cookie,key)).json()));
    expect(holds[0].id).toBeDefined();
    expect(holds[0]).toEqual(holds[1]);
    expect(await stats()).toEqual({active_holds_count:2,sold_count:0});
    const unavailable=await call('/reservations/quote',selection,cookie);
    expect(unavailable.status).toBe(409);
    expect((await unavailable.json()).error.code).toBe('SECTOR_CAPACITY_EXCEEDED');
    await pool.query("UPDATE reservations SET expires_at=now()-interval '1 second' WHERE id=$1",[holds[0].id]);
    expect(await (await call('/reservations/quote',selection,cookie)).json()).toEqual({unitCents:12000});
    expect(await stats()).toEqual({active_holds_count:2,sold_count:0});
    await core.reservations.expire();
  });

  test('reserva, pago simulado, propiedad de Wallet y rotación de sesión',async()=>{
    const renewed=await id('renew',{},cookie);
    expect(renewed.status).toBe(200);
    expect((await id('profile',undefined,cookie)).status).toBe(401);
    cookie=readCookie(renewed);
    const hold=await call('/reservations/hold',{eventId:'concert',sectorId:'general',quantity:2},cookie,randomUUID());
    expect(hold.status).toBe(200);
    const input={reservationId:(await hold.json()).id,method:'card'};
    const key=randomUUID();
    const paid=await (await call('/payments/demo',input,cookie,key)).json();
    expect(await (await call('/payments/demo',input,cookie,key)).json()).toEqual(paid);
    expect(paid.tickets).toHaveLength(2);
    expect((await call('/tickets/mine')).status).toBe(401);
    expect(await (await call('/tickets/mine',undefined,cookie)).json()).toEqual(
      paid.tickets.map(ticket=>({...ticket,unitCents:12000,issuedAt:expect.any(String),admittedAt:null,revoked:false})));
    const otherEmail='other@example.test';
    await id('register',{email:otherEmail,name:'Otra persona',password});
    const other=readCookie(await id('login',{email:otherEmail,password}));
    await id('verify-email',{email:otherEmail,code:latest(otherEmail,'verify')},other);
    expect(await (await call('/tickets/mine',undefined,other)).json()).toEqual([]);
    expect((await call('/reservations/hold',{eventId:'concert',sectorId:'general',quantity:1},other,randomUUID())).status).toBe(409);
  });

  test('recuperación genérica y de un uso invalida sesiones; logout y límites',async()=>{
    const unknown=await id('forgot-password',{email:'unknown@example.test'});
    const valid=await id('forgot-password',{email:credentials.email});
    expect(unknown.status).toBe(202);
    expect(await unknown.json()).toEqual(await valid.json());
    resetToken=latest(credentials.email,'reset');
    await pool.query("UPDATE identity_challenges SET expires_at=now()-interval '1 second',issued_at=now()-interval '61 seconds' WHERE purpose='reset'");
    const update={token:resetToken,password:'otro-password-largo-008'};
    expect((await id('reset-password',update)).status).toBe(400);
    await id('forgot-password',{email:credentials.email});
    update.token=latest(credentials.email,'reset');
    expect((await id('reset-password',update)).status).toBe(200);
    expect((await id('reset-password',update)).status).toBe(400);
    expect((await id('profile',undefined,cookie)).status).toBe(401);
    expect((await id('login',credentials)).status).toBe(401);
    const login=await id('login',{...credentials,password:update.password});
    expect(login.status).toBe(200);
    const current=readCookie(login);
    expect((await id('profile',{name:'Nombre actualizado',phone:'+51900000000',role:'ADMIN'},current)).status).toBe(200);
    const saved=await id('profile',undefined,current);
    expect(await saved.json()).toMatchObject({name:'Nombre actualizado',phone:'+51900000000',role:'FAN'});
    const avatar='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQ==';
    expect((await id('profile',{name:'Nombre actualizado',phone:null,avatar},current)).status).toBe(200);
    expect(await (await id('profile',undefined,current)).json()).toMatchObject({avatar});
    expect((await id('profile',{name:'Nombre actualizado',phone:null,avatar:'https://example.test/photo.jpg'},current)).status).toBe(400);
    expect((await id('profile',{name:'Nombre actualizado',phone:null,avatar:null},current)).status).toBe(200);
    expect(await (await id('profile',undefined,current)).json()).not.toHaveProperty('avatar');
    expect((await id('change-password',{currentPassword:'incorrecta',password},current)).status).toBe(403);
    expect((await id('change-password',{currentPassword:update.password,password},current)).status).toBe(200);
    expect((await id('profile',undefined,current)).status).toBe(401);
    expect((await id('logout',{},current)).status).toBe(200);
    expect((await id('profile',undefined,current)).status).toBe(401);
    for(let attempt=0;attempt<10;attempt++)await id('login',{email:'spam@example.test',password});
    expect((await id('login',{email:'spam@example.test',password})).status).toBe(429);
  });
});
