const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { createInterface } = require('node:readline/promises');

function client(value) {
  const origin = new URL(value);
  assert(origin.protocol === 'https:' && origin.origin === value, 'Se requiere un origen HTTPS exacto.');
  let cookie = '';
  return async (path, body, status=200, key) => {
    const response = await fetch(origin.origin + '/api/v1' + path, {
      method:body === undefined?'GET':'POST', redirect:'error', signal:AbortSignal.timeout(20000),
      headers:{ Origin:origin.origin, ...(cookie?{Cookie:cookie}:{}),
        ...(key?{'Idempotency-Key':key}:{}), ...(body===undefined?{}:{'Content-Type':'application/json'}) },
      body:body===undefined?undefined:JSON.stringify(body),
    });
    const result = await response.json();
    assert.equal(response.status,status,path+' · '+(result.error?.code??'HTTP'));
    for (const line of response.headers.getSetCookie()) {
      if (line.startsWith('aforo_session=')) {
        assert(/;\s*Secure/i.test(line) && /;\s*HttpOnly/i.test(line), 'La cookie de producción debe usar Secure y HttpOnly.');
        cookie = line.split(';')[0];
      }
    }
    return result;
  };
}

async function account(call, role, consoleInput) {
  const email=process.env['AFORO_SMOKE_'+role+'_EMAIL'];
  const password=process.env['AFORO_SMOKE_'+role+'_PASSWORD'];
  assert(email && password, 'Faltan las credenciales académicas para '+role);
  if (process.env.AFORO_SMOKE_REGISTER==='1')
    await call('/identity/register',{email,password,name:'Ensayo '+role},202);
  const profile=await call('/identity/login',{email,password});
  if (!profile.verified) {
    const code=await consoleInput.question('Ingresa en el terminal el código Resend de '+role+': ');
    assert(/^\d{6}$/.test(code),'Código inválido.');
    await call('/identity/verify-email',{email,code});
  }
  assert.equal((await call('/identity/profile')).verified,true);
  return email;
}

async function main() {
  assert.equal(process.env.AFORO_SMOKE_ALLOW_WRITES,'1','La prueba crea un evento académico y emite un boleto de ensayo.');
  const studio=client(process.env.AFORO_SMOKE_STUDIO_ORIGIN);
  const web=client(process.env.AFORO_SMOKE_WEB_ORIGIN);
  const access=client(process.env.AFORO_SMOKE_ACCESS_ORIGIN);
  const prompt=createInterface({input:process.stdin,output:process.stdout});
  try {
    await account(studio,'STUDIO',prompt);
    await account(web,'WEB',prompt);
    const operator=await account(access,'ACCESS',prompt);
    const name='ENSAYO AFORO '+randomUUID().slice(0,8);
    const organization=await studio('/studio/organizations',{name},201);
    const scope={organizationId:organization.id};
    const venue=await studio('/studio/venues',{...scope,details:{location:{name:'Recinto académico',city:'Ayacucho'}}},201);
    const date=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
    const event=await studio('/studio/events',{...scope,details:{name,date,venueId:venue.id,
      place:'Recinto académico',sectors:[{id:'general',name:'General',price:40,capacity:10}],
      status:'Borrador',capacity:10,sold:0,revenue:0,time:'20:00',theme:'indie',
      day:date.slice(-2),month:'DEMO'}},201);
    const published=await studio('/studio/publish',{...scope,id:event.id});
    assert((await web('/catalog/published')).some(item=>item.id===published.eventId));
    const selection={eventId:published.eventId,sectorId:'general',quantity:1};
    const quote=await web('/reservations/quote',selection);
    assert.equal(quote.unitCents,4000);
    const holdKey=randomUUID();
    const request={...selection,expectedUnitCents:quote.unitCents};
    const hold=await web('/reservations/hold',request,200,holdKey);
    assert.equal((await web('/reservations/hold',request,200,holdKey)).id,hold.id);
    const paid=await web('/payments/demo',{reservationId:hold.id,method:'card'},200,randomUUID());
    assert.equal(paid.simulation,true);
    const ticket=(await web('/tickets/mine')).find(item=>item.orderId===paid.order.id);
    assert(ticket && ticket.token===paid.tickets[0].token);
    const gate=await studio('/studio/assignments',{...scope,eventId:event.id,email:operator,gate:'Puerta de ensayo',sectorId:'general'},201);
    assert((await access('/gate/assignments')).some(item=>item.id===gate.id));
    const scan={assignmentId:gate.id,token:ticket.token};
    assert.equal((await access('/gate/scan',{...scan,attemptId:randomUUID()})).admitted,true);
    assert.equal((await access('/gate/scan',{...scan,attemptId:randomUUID()})).admitted,false);
    await web('/identity/logout',{});
    await web('/identity/profile',undefined,401);
    console.log(JSON.stringify({registrationRequested:process.env.AFORO_SMOKE_REGISTER==='1',
      studioPublication:true,webQuote:true,holdIdempotency:true,simulation:true,wallet:true,access:true,duplicateRejected:true,logout:true}));
  } finally { prompt.close(); }
}

main().catch(error=>{console.error(error.name==='AssertionError'?error.message:error.code??error.name);process.exitCode=1;});
