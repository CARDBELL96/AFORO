const { randomUUID }=require('node:crypto');
const { Pool }=require('pg');
const { createCore }=require('../dist/core');
const { httpServer }=require('../dist/http');
const { spec }=require('../dist/openapi');
const { migrate }=require('../dist/db/deploy');

const integration=process.env.DATABASE_URL ? test : test.skip;
integration('Studio publica, Web compra y Access admite una sola vez con alcance de organización y puerta',async()=>{
  const schema='ecosystem_'+randomUUID().replaceAll('-','');
  const admin=new Pool({connectionString:process.env.DATABASE_URL});
  const pool=new Pool({connectionString:process.env.DATABASE_URL, options:'-c search_path='+schema});
  const mailbox=new Map();
  const core=createCore(pool,'j'.repeat(32),undefined,undefined,{
    secret:'s'.repeat(32),mail:{async send(email,purpose,value){if(purpose==='verify')mailbox.set(email,value);}},
  });
  const server=httpServer(core,spec);
  try {
    await admin.query('CREATE SCHEMA '+schema);
    await migrate(pool);
    const tables=await pool.query('SELECT count(*)::int AS count FROM information_schema.tables WHERE table_schema=$1',[schema]);
    expect(tables.rows[0].count).toBe(26);
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+server.address().port+'/api/v1';
    async function call(path,input,session,key) {
      const headers={};
      if(input!==undefined)headers['Content-Type']='application/json';
      if(session)headers.cookie=session;
      if(key)headers['Idempotency-Key']=key;
      const response=await fetch(origin+path,{headers,method:input===undefined?'GET':'POST',body:input===undefined?undefined:JSON.stringify(input)});
      return {status:response.status,data:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
    }
    async function user(name){
      const email=name+'@example.test';
      const input={email,password:'contraseña-larga-ecosystem'};
      expect((await call('/identity/register',{...input,name})).status).toBe(202);
      const {cookie}=await call('/identity/login',input);
      expect((await call('/identity/verify-email',{email,code:mailbox.get(email)},cookie)).status).toBe(200);
      return {email,cookie};
    }
    const organizer=await user('organizer'), other=await user('other'), operator=await user('gate');
    const {data:org}=await call('/studio/organizations',{name:'Ensayo aislado'},organizer.cookie);
    const {data:otherOrg}=await call('/studio/organizations',{name:'Otra organización'},other.cookie);
    const scope={organizationId:org.id};
    expect((await call('/studio/workspace',scope,other.cookie)).status).toBe(403);
    const {data:venue}=await call('/studio/venues',{...scope,details:{location:{name:'Recinto de ensayo',city:'Ayacucho'}}},organizer.cookie);
    expect((await call('/studio/workspace',{organizationId:otherOrg.id},other.cookie)).data.venues).toEqual([]);
    expect((await call('/studio/events',{organizationId:otherOrg.id,details:{name:'Recinto ajeno',venueId:venue.id}},other.cookie)).status).toBe(409);
    const image=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAACklEQVR4nGMAAQAABQABNblpDQAAAABJRU5ErkJggg==','base64');
    const {status:imageStatus,data:media}=await call('/studio/media',{...scope,type:'image/png',content:image.toString('base64')},organizer.cookie);
    expect(imageStatus).toBe(201);
    expect((await call('/studio/media/read',{...scope,id:media.id},other.cookie)).status).toBe(403);
    expect((await call('/studio/media/read',{organizationId:otherOrg.id,id:media.id},other.cookie)).status).toBe(404);
    expect((await fetch(origin+'/catalog/media?id='+media.id)).status).toBe(404);
    const details={name:'Ensayo AFORO',venueId:venue.id,date:'2027-02-01',images:{cover:media.id},
      sectors:[{id:'general',name:'General',capacity:1,price:40}]};
    const {data:draft}=await call('/studio/events',{...scope,details},organizer.cookie);
    expect((await call('/catalog/published')).data).toEqual([]);
    expect((await call('/studio/publish',{...scope,id:draft.id},other.cookie)).status).toBe(403);
    const {data:{eventId}}=await call('/studio/publish',{...scope,id:draft.id},organizer.cookie);
    expect((await call('/catalog/published')).data).toMatchObject([{id:eventId,sectors:[{priceCents:4000,available:1}]}]);
    const publishedImage=await fetch(origin+'/catalog/media?id='+media.id);
    expect(Buffer.from(await publishedImage.arrayBuffer())).toEqual(image);
    await call('/studio/venues',{...scope,id:venue.id,details:{location:{name:'Cambio privado'}}},organizer.cookie);
    expect((await call('/catalog/published')).data[0].venue.name).toBe('Recinto de ensayo');
    const hold={eventId,sectorId:'general',quantity:1};
    const requests=await Promise.all([call('/reservations/hold',hold,other.cookie,randomUUID()),call('/reservations/hold',hold,organizer.cookie,randomUUID())]);
    expect(requests.map(r=>r.status).sort()).toEqual([200,409]);
    const buyerIndex=requests.findIndex(r=>r.status===200);
    const buyer=buyerIndex===0?other:organizer;
    const paid=await call('/payments/demo',{reservationId:requests[buyerIndex].data.id,method:'card'},buyer.cookie,randomUUID());
    expect(paid.status).toBe(200);
    const wallet=await call('/tickets/mine',undefined,buyer.cookie);
    const token=wallet.data[0].token;
    expect(paid.data.tickets[0].token).toBe(token);
    const {status,data:gate}=await call('/studio/assignments',{...scope,eventId:draft.id,email:operator.email,gate:'Puerta norte',sectorId:'general'},organizer.cookie);
    expect(status).toBe(201);
    const memberList=await call('/studio/team',scope,organizer.cookie);
    expect(memberList.status).toBe(200);
    const member=memberList.data.find(row=>row.email===operator.email);
    expect(member).toMatchObject({role:'GATE_OPERATOR',suspended:false});
    expect((await call('/studio/team',scope,other.cookie)).status).toBe(403);
    const suspension={...scope,memberId:member.id,suspended:true};
    expect((await call('/studio/team/status',suspension,other.cookie)).status).toBe(403);
    expect((await call('/studio/team/status',suspension,organizer.cookie)).status).toBe(200);
    expect((await call('/gate/assignments',undefined,operator.cookie)).data).toEqual([]);
    expect((await call('/gate/history',{assignmentId:gate.id},operator.cookie)).status).toBe(403);
    expect((await call('/studio/team/status',{...suspension,suspended:false},organizer.cookie)).status).toBe(200);
    const audit=await pool.query('SELECT suspended FROM identity_membership_audit WHERE member_id=$1 ORDER BY id',[member.id]);
    expect(audit.rows).toEqual([{suspended:true},{suspended:false}]);
    expect((await call('/gate/assignments',undefined,operator.cookie)).data).toHaveLength(1);
    const scan={assignmentId:gate.id,token,attemptId:randomUUID()};
    expect((await call('/gate/scan',scan,other.cookie)).status).toBe(403);
    const scans=await Promise.all([call('/gate/scan',scan,operator.cookie),call('/gate/scan',{...scan,attemptId:randomUUID()},operator.cookie)]);
    expect(scans.map(r=>r.data.admitted).sort()).toEqual([false,true]);
    expect((await call('/gate/scan',scan,operator.cookie)).data).toEqual(scans[0].data);
    expect((await call('/gate/history',{assignmentId:gate.id},operator.cookie)).data).toMatchObject({admitted:1});
    const operation={...scope,eventId:draft.id,sector:'general',query:wallet.data[0].id.slice(0,8)};
    expect((await call('/studio/operations',operation,other.cookie)).status).toBe(403);
    const report=await call('/studio/operations',operation,organizer.cookie);
    expect(report.status).toBe(200);
    expect(report.data.tickets.rows).toMatchObject([{id:wallet.data[0].id,used:true,revoked:false}]);
    expect(report.data.tickets.rows[0]).not.toHaveProperty('token');
    expect(report.data.buyers).toContainEqual({sectorId:'general',buyers:1,issued:1});
    expect(report.data.activity.sectors).toEqual([{sectorId:'general',admitted:1,rejected:1}]);
    const settings={name:'Nombre editado',contactEmail:'contact@example.test',logoId:media.id};
    expect((await call('/studio/settings',{...scope,settings},other.cookie)).status).toBe(403);
    expect((await call('/studio/settings',{...scope,settings},organizer.cookie)).status).toBe(200);
    expect((await call('/studio/settings',scope,organizer.cookie)).data).toEqual(settings);
    expect((await call('/studio/workspace',scope,organizer.cookie)).data.events[0]).toMatchObject({
      admitted:1,rejected:1,revenueCents:4000,payments:[{quantity:1,cents:4000,sectorId:'general'}],
    });
    await pool.query('INSERT INTO ticket_revocations(ticket_id) VALUES($1)',[wallet.data[0].id]);
    expect((await call('/gate/scan',{...scan,attemptId:randomUUID()},operator.cookie)).data.error.code).toBe('TICKET_REVOKED');
    const revoke={...suspension,revoke:true};
    expect((await call('/studio/team/status',revoke,other.cookie)).status).toBe(403);
    expect((await call('/studio/team/status',revoke,organizer.cookie)).status).toBe(200);
    expect((await call('/studio/team/status',{...suspension,suspended:false},organizer.cookie)).status).toBe(404);
    expect((await call('/gate/assignments',undefined,operator.cookie)).data).toEqual([]);
    expect((await call('/gate/history',{assignmentId:gate.id},operator.cookie)).status).toBe(403);
    expect((await pool.query('SELECT count(*)::int AS total FROM access_gate_assignments WHERE id=$1',[gate.id])).rows[0].total).toBe(1);
    expect((await pool.query('SELECT revoked FROM identity_membership_audit WHERE member_id=$1 ORDER BY id DESC LIMIT 1',[member.id])).rows).toEqual([{revoked:true}]);
    expect((await call('/catalog/published')).data[0].sectors[0].available).toBe(0);
  } finally {
    if(server.listening)await new Promise(resolve=>server.close(resolve));
    await pool.end();
    await admin.end();
  }
},45000);
