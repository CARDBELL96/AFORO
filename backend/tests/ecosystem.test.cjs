const { createHmac, randomUUID }=require('node:crypto');
const { Pool }=require('pg');
const { createCore }=require('../dist/core');
const { httpServer }=require('../dist/http');
const { spec }=require('../dist/openapi');
const { migrate }=require('../dist/db/deploy');
const { MercadoPagoOrders }=require('../dist/modules/payments/infrastructure/mercado-pago-order');

const integration=process.env.DATABASE_URL ? test : test.skip;
integration.each(['demo','sandbox'])('Studio publica, Web compra (%s) y Access admite una sola vez',async(channel)=>{
  const schema='ecosystem_'+randomUUID().replaceAll('-','');
  const admin=new Pool({connectionString:process.env.DATABASE_URL});
  const pool=new Pool({connectionString:process.env.DATABASE_URL, options:'-c search_path='+schema});
  const mailbox=new Map();
  const providerId='ORDTST'+randomUUID().replaceAll('-','').toUpperCase();
  const webhookSecret='prueba-firma-mercado-pago-local';
  let providerOrder;
  const config={token:'TEST-credencial-sintetica',sellerId:'123456789',webhookSecret,webOrigin:'https://example.test'};
  const provider=new MercadoPagoOrders(config,async(url,input)=>{
    expect(new URL(url).origin).toBe('https://api.mercadopago.com');
    if(url.endsWith('/users/me'))return Response.json({id:123456789,site_id:'MPE',tags:['test_user']});
    if(input.method==='POST'){
      const body=JSON.parse(input.body);
      expect(body.total_amount).toBe('40.00');
      expect(input.headers['X-Idempotency-Key']).toBe(body.external_reference);
      providerOrder={id:providerId,user_id:'123456789',external_reference:body.external_reference,total_amount:body.total_amount,
        total_paid_amount:'0',country_code:'PER',currency:'PEN',type:'online',status:'created',status_detail:'created',
        checkout_url:'https://www.mercadopago.com.pe/checkout/v1/redirect?order_id='+providerId};
      return Response.json(providerOrder);
    }
    expect(url.endsWith('/v1/orders/'+providerId)).toBe(true);
    return Response.json(providerOrder);
  });
  const core=createCore(pool,'j'.repeat(32),undefined,undefined,{
    secret:'s'.repeat(32),mail:{async send(email,purpose,value){if(purpose==='verify')mailbox.set(email,value);}},
  },channel==='sandbox'?{gateway:provider,webhookSecret}:undefined);
  const server=httpServer(core,spec);
  try {
    await admin.query('CREATE SCHEMA '+schema);
    await migrate(pool);
    const tables=await pool.query('SELECT count(*)::int AS count FROM information_schema.tables WHERE table_schema=$1',[schema]);
    expect(tables.rows[0].count).toBe(32);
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
    async function user(name,pendingInvitation){
      const email=name+'@example.test';
      const input={email,password:'contraseña-larga-ecosystem'};
      expect((await call('/identity/register',{...input,name})).status).toBe(202);
      const {cookie}=await call('/identity/login',input);
      if(pendingInvitation)
        expect((await call('/studio/team/invitations/accept',{token:pendingInvitation},cookie)).status).toBe(403);
      expect((await call('/identity/verify-email',{email,code:mailbox.get(email)},cookie)).status).toBe(200);
      return {email,cookie};
    }
    const organizer=await user('organizer'), other=await user('other');
    const {data:org}=await call('/studio/organizations',{name:'Ensayo aislado'},organizer.cookie);
    const {data:otherOrg}=await call('/studio/organizations',{name:'Otra organización'},other.cookie);
    const scope={organizationId:org.id};
    expect((await call('/studio/admin/overview',undefined,organizer.cookie)).status).toBe(403);
    await pool.query('INSERT INTO identity_global_administrators SELECT id FROM identity_users WHERE email=$1',[other.email]);
    expect((await call('/studio/admin/overview',undefined,other.cookie)).data).toMatchObject({organizations:2,organizers:2});
    const otherId=(await call('/identity/profile',undefined,other.cookie)).data.id;
    const organizerId=(await call('/identity/profile',undefined,organizer.cookie)).data.id;
    const administrate=(action,target,extra={})=>call('/studio/admin/action',{action,target,...extra},other.cookie);
    expect((await call('/studio/admin/action',{action:'suspendOrganization',target:org.id},organizer.cookie)).status).toBe(403);
    expect((await administrate('revokeAdmin',otherId)).data.error.code).toBe('LAST_ADMIN');
    expect((await administrate('removeOwner',organizerId,{organizationId:org.id})).data.error.code).toBe('LAST_OWNER');
    expect((await administrate('suspendAccount',organizerId)).data.error.code).toBe('LAST_OWNER');
    expect((await administrate('suspendOrganization',org.id)).status).toBe(200);
    expect((await call('/studio/workspace',scope,organizer.cookie)).status).toBe(403);
    expect((await administrate('resumeOrganization',org.id)).status).toBe(200);
    const managedAccount={...scope,name:'Operador administrado',email:'managed@example.test',role:'GATE_OPERATOR'};
    const createManaged=cookie=>call('/studio/admin/accounts/create',managedAccount,cookie);
    expect((await createManaged(organizer.cookie)).status).toBe(403);
    const managed=await createManaged(other.cookie);
    expect(managed.status).toBe(201);
    expect(managed.data).toMatchObject({mustChangePassword:true,verified:false,administrativelyActivated:true});
    const managedLogin=password=>call('/identity/login',{email:managedAccount.email,password});
    await pool.query("UPDATE identity_users SET temporary_password_expires_at=now()-interval '1 second' WHERE id=$1",[managed.data.id]);
    expect((await managedLogin(managed.data.temporaryPassword)).data.error.code).toBe('TEMPORARY_PASSWORD_EXPIRED');
    const reset=await call('/studio/admin/accounts/reset-password',{target:managed.data.id},other.cookie);
    expect(reset.status).toBe(200);
    expect((await managedLogin(managed.data.temporaryPassword)).status).toBe(401);
    const temporarySession=await managedLogin(reset.data.temporaryPassword);
    expect(temporarySession.status).toBe(200);
    expect((await call('/gate/assignments',undefined,temporarySession.cookie)).status).toBe(403);
    const password='Nueva-clave-local-2026!';
    expect((await call('/identity/change-password',{currentPassword:reset.data.temporaryPassword,password},temporarySession.cookie)).status).toBe(200);
    expect((await call('/identity/profile',undefined,temporarySession.cookie)).status).toBe(401);
    const activeSession=await managedLogin(password);
    expect(activeSession.status).toBe(200);
    expect((await call('/gate/assignments',undefined,activeSession.cookie)).status).toBe(200);
    expect((await administrate('suspendAccount',managed.data.id)).status).toBe(200);
    expect((await call('/identity/profile',undefined,activeSession.cookie)).status).toBe(401);
    const removeAccount=target=>call('/studio/admin/accounts/delete',{target},other.cookie);
    expect((await removeAccount(organizerId)).data.error.code).toBe('LAST_OWNER');
    expect((await removeAccount(managed.data.id)).data).toEqual({mode:'logical_delete'});
    expect((await managedLogin(password)).status).toBe(401);
    expect((await removeAccount(managed.data.id)).status).toBe(404);
    expect((await call('/studio/admin/overview',undefined,other.cookie)).data.audit).toEqual(expect.arrayContaining([
      expect.objectContaining({action:'suspendOrganization',target:org.id}),
    ]));
    const invitationInput={...scope,email:'gate@example.test',name:'Operador de ensayo',role:'GATE_OPERATOR'};
    expect((await call('/studio/team/invitations/create',invitationInput,other.cookie)).status).toBe(403);
    const invitation=await call('/studio/team/invitations/create',invitationInput,organizer.cookie);
    expect(invitation.status).toBe(201);
    const {token:inviteToken}=invitation.data;
    const operator=await user('gate',inviteToken);
    expect((await call('/studio/team/invitations',scope,organizer.cookie)).data[0]).not.toHaveProperty('token');
    expect((await call('/studio/team/invitations/accept',{token:inviteToken},other.cookie)).status).toBe(409);
    const accepted=await Promise.all([1,2].map(()=>call('/studio/team/invitations/accept',{token:inviteToken},operator.cookie)));
    expect(accepted.map(response=>response.status).sort()).toEqual([200,409]);
    const cancelled=await call('/studio/team/invitations/create',{...invitationInput,email:other.email},organizer.cookie);
    expect((await call('/studio/team/invitations/cancel',{...scope,invitationId:cancelled.data.id},organizer.cookie)).status).toBe(200);
    expect((await call('/studio/team/invitations/accept',{token:cancelled.data.token},other.cookie)).status).toBe(409);
    const expired=await call('/studio/team/invitations/create',{...invitationInput,email:other.email},organizer.cookie);
    await pool.query("UPDATE identity_organization_invitations SET expires_at=now()-interval '1 second' WHERE id=$1",[expired.data.id]);
    expect((await call('/studio/team/invitations/accept',{token:expired.data.token},other.cookie)).status).toBe(409);
    const renewal={...scope,invitationId:expired.data.id};
    expect((await call('/studio/team/invitations/renew',renewal,other.cookie)).status).toBe(403);
    const renewed=await Promise.all([1,2].map(()=>call('/studio/team/invitations/renew',renewal,organizer.cookie)));
    expect(renewed.map(response=>response.status).sort()).toEqual([201,404]);
    const replacement=renewed.find(response=>response.status===201).data;
    expect(replacement.token).not.toBe(expired.data.token);
    const history=(await call('/studio/team/invitations',scope,organizer.cookie)).data;
    expect(history).toEqual(expect.arrayContaining([
      expect.objectContaining({id:expired.data.id,status:'cancelled'}),
      expect.objectContaining({id:replacement.id,status:'pending',email:other.email,role:'GATE_OPERATOR'}),
    ]));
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
    const lifecycle=(eventId,action,cookie=organizer.cookie)=>call('/studio/events/lifecycle',{...scope,eventId,action},cookie);
    const edited=await call('/studio/events',{...scope,id:draft.id,details:{...details,name:'Ensayo AFORO editado'}},organizer.cookie);
    expect(edited.status).toBe(200);
    expect(edited.data.id).toBe(draft.id);
    expect((await call('/catalog/published')).data).toEqual([]);
    expect((await call('/studio/publish',{...scope,id:draft.id},other.cookie)).status).toBe(403);
    const {data:{eventId}}=await call('/studio/publish',{...scope,id:draft.id},organizer.cookie);
    expect((await call('/catalog/published')).data).toMatchObject([{id:eventId,sectors:[{priceCents:4000,available:1}]}]);
    expect((await lifecycle(draft.id,'archive',other.cookie)).status).toBe(403);
    expect((await lifecycle(draft.id,'archive')).data.status).toBe('archived');
    expect((await call('/catalog/published')).data).toEqual([]);
    expect((await lifecycle(draft.id,'restore')).data.status).toBe('active');
    expect((await call('/catalog/published')).data[0].id).toBe(eventId);
    const disposable=await call('/studio/events',{...scope,details:{...details,name:'Evento temporal'}},organizer.cookie);
    expect((await call('/studio/publish',{...scope,id:disposable.data.id},organizer.cookie)).status).toBe(200);
    expect((await lifecycle(disposable.data.id,'cancel')).data.status).toBe('cancelled');
    expect((await call('/catalog/published')).data.map(event=>event.id)).toEqual([eventId]);
    expect((await lifecycle(disposable.data.id,'delete')).data).toMatchObject({deleted:true});
    const publishedImage=await fetch(origin+'/catalog/media?id='+media.id);
    expect(Buffer.from(await publishedImage.arrayBuffer())).toEqual(image);
    await call('/studio/venues',{...scope,id:venue.id,details:{location:{name:'Cambio privado'}}},organizer.cookie);
    expect((await call('/catalog/published')).data[0].venue.name).toBe('Recinto de ensayo');
    const hold={eventId,sectorId:'general',quantity:1};
    const requests=await Promise.all([call('/reservations/hold',hold,other.cookie,randomUUID()),call('/reservations/hold',hold,organizer.cookie,randomUUID())]);
    expect(requests.map(r=>r.status).sort()).toEqual([200,409]);
    const buyerIndex=requests.findIndex(r=>r.status===200);
    const buyer=buyerIndex===0?other:organizer;
    const reservationId=requests[buyerIndex].data.id;
    const payment={reservationId,method:'card'};
    let demoTickets;
    if(channel==='sandbox'){
      const started=await call('/payments/mercado-pago/start',{reservationId},buyer.cookie);
      expect(started.status).toBe(200);
      expect((await call('/payments/mercado-pago/start',{reservationId},buyer.cookie)).data).toEqual(started.data);
      expect((await call('/payments/demo',payment,buyer.cookie,randomUUID())).status).toBe(409);
      expect((await call('/payments/mercado-pago/status',{reservationId},buyer.cookie)).data.state).toBe('pending');
      expect((await call('/tickets/mine',undefined,buyer.cookie)).data).toHaveLength(0);
      const hook=origin+'/payments/mercado-pago/webhook?type=order&data.id='+providerId;
      expect((await fetch(hook,{method:'POST'})).status).toBe(403);
      const ts=String(Date.now()),requestId=randomUUID();
      const signature=createHmac('sha256',webhookSecret).update(`id:${providerId.toLowerCase()};request-id:${requestId};ts:${ts};`).digest('hex');
      providerOrder={...providerOrder,status:'processed',status_detail:'accredited',total_paid_amount:'40'};
      const notify=()=>fetch(hook,{method:'POST',headers:{'x-request-id':requestId,'x-signature':`ts=${ts},v1=${signature}`}});
      providerOrder={...providerOrder,total_paid_amount:'39.99'};
      expect((await notify()).status).toBe(200);
      expect((await call('/tickets/mine',undefined,buyer.cookie)).data).toEqual([]);
      providerOrder={...providerOrder,total_paid_amount:'40'};
      expect((await Promise.all([notify(),notify()])).map(response=>response.status)).toEqual([200,200]);
      expect((await call('/payments/mercado-pago/status',{reservationId},buyer.cookie)).data.state).toBe('paid');
      const settledWallet=(await call('/tickets/mine',undefined,buyer.cookie)).data;
      const delayedRequestId=randomUUID();
      const delayedSignature=createHmac('sha256',webhookSecret)
        .update(`id:${providerId.toLowerCase()};request-id:${delayedRequestId};ts:${ts};`).digest('hex');
      providerOrder={...providerOrder,status:'created',status_detail:'created',total_paid_amount:'0'};
      expect((await fetch(hook,{method:'POST',headers:{
        'x-request-id':delayedRequestId,'x-signature':`ts=${ts},v1=${delayedSignature}`,
      }})).status).toBe(200);
      expect((await call('/payments/mercado-pago/status',{reservationId},buyer.cookie)).data.state).toBe('paid');
      expect((await call('/tickets/mine',undefined,buyer.cookie)).data).toEqual(settledWallet);
    }else{
      const paid=await call('/payments/demo',payment,buyer.cookie,randomUUID());
      expect(paid.status).toBe(200);
      demoTickets=paid.data.tickets;
    }
    const wallet=await call('/tickets/mine',undefined,buyer.cookie);
    expect((await lifecycle(draft.id,'delete')).data.error.code).toBe('EVENT_HAS_HISTORY');
    expect(wallet.data).toHaveLength(1);
    const token=wallet.data[0].token;
    if(demoTickets)expect(demoTickets[0].token).toBe(token);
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
    await expect(core.access.scan(token,randomUUID(),{id:gate.id,eventId:'studio-other-event',sectorId:'general'}))
      .rejects.toMatchObject({code:'OTHER_EVENT'});
    await expect(core.access.scan(token,randomUUID(),{id:gate.id,eventId,sectorId:'vip'}))
      .rejects.toMatchObject({code:'SECTOR_FORBIDDEN'});
    const [scans,buyerWallet,workspace]=await Promise.all([
      Promise.all([call('/gate/scan',scan,operator.cookie),call('/gate/scan',{...scan,attemptId:randomUUID()},operator.cookie)]),
      call('/tickets/mine',undefined,buyer.cookie),
      call('/studio/workspace',scope,organizer.cookie),
    ]);
    expect(buyerWallet.status).toBe(200);
    expect(buyerWallet.data).toHaveLength(1);
    expect(workspace.status).toBe(200);
    expect(scans.map(r=>r.data.admitted).sort()).toEqual([false,true]);
    expect((await call('/gate/scan',scan,operator.cookie)).data).toEqual(scans[0].data);
    expect((await call('/gate/history',{assignmentId:gate.id},operator.cookie)).data).toMatchObject({admitted:1});
    const operation={...scope,eventId:draft.id,sector:'general',query:wallet.data[0].id.slice(0,8)};
    expect((await call('/studio/operations',operation,other.cookie)).status).toBe(403);
    const report=await call('/studio/operations',operation,organizer.cookie);
    expect(report.status).toBe(200);
    expect(report.data.tickets.rows).toMatchObject([{id:wallet.data[0].id,used:true,revoked:false}]);
    expect(report.data.tickets.rows[0]).not.toHaveProperty('token');
    expect(report.data.buyers).toContainEqual({sectorId:'general',buyers:1,issued:1,admitted:1});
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
    expect((await call('/studio/assignments/list',scope,other.cookie)).status).toBe(403);
    expect((await call('/studio/assignments/list',scope,organizer.cookie)).data).toMatchObject([{id:gate.id,revokedAt:null}]);
    expect((await call('/studio/assignments/revoke',{...scope,assignmentId:gate.id},organizer.cookie)).status).toBe(200);
    expect((await call('/gate/scan',scan,operator.cookie)).status).toBe(403);
    expect((await call('/studio/assignments/list',scope,organizer.cookie)).data[0].revokedAt).toBeTruthy();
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
