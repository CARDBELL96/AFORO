const assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {writeFileSync}=require('node:fs');
const address=new URL(process.env.AFORO_API_ORIGIN||'http://127.0.0.1:'+(process.env.AFORO_PORT||4310));
if (address.username || address.password || address.pathname!=='/' || address.search || address.hash ||
    (address.protocol!=='https:' && !(address.protocol==='http:' && address.hostname==='127.0.0.1'))) {
  throw new Error('Usa el origen HTTPS autorizado de API Core o localhost.');
}
const base=address.origin;
async function call(path,data,token,key) {
  const headers={};
  if(data)headers['Content-Type']='application/json';
  if(token)headers.Authorization='Bearer '+token;
  if(key)headers['Idempotency-Key']=key;
  const res=await fetch(base+path,{method:data?'POST':'GET',headers,body:data?JSON.stringify(data):undefined});
  const json=await res.json();
  assert.equal(res.status,200,JSON.stringify(json));
  return json;
}
async function run() {
  const catalog=await call('/api/v1/catalog/events');
  const event=catalog.find(e=>e.slug==='the-1975-aforo-sessions');
  const buyer=(await call('/api/v1/identity/demo-session',{role:'FAN'})).token;
  const operator=(await call('/api/v1/identity/demo-session',{role:'GATE_OPERATOR',operatorKey:process.env.AFORO_OPERATOR_KEY})).token;
  const holdKey=randomUUID(),paymentKey=randomUUID(),attemptId=randomUUID();
  const input={eventId:event.id,sectorId:'general',quantity:2};
  const hold=await call('/api/v1/reservations/hold',input,buyer,holdKey);
  assert.deepEqual(await call('/api/v1/reservations/hold',input,buyer,holdKey),hold);
  const payment={reservationId:hold.id,method:'yape'};
  const paid=await call('/api/v1/payments/demo',payment,buyer,paymentKey);
  assert.deepEqual(await call('/api/v1/payments/demo',payment,buyer,paymentKey),paid);
  assert.equal(paid.tickets.length,2);
  const scan={attemptId,token:paid.tickets[0].token};
  const first=await call('/api/v1/access/validate-entry',scan,operator);
  assert.equal(first.admitted,true);
  assert.deepEqual(await call('/api/v1/access/validate-entry',scan,operator),first);
  const repeat=await call('/api/v1/access/validate-entry',{...scan,attemptId:randomUUID()},operator);
  assert.equal(repeat.admitted,false);
  const spec=await call('/openapi.json');
  const evidence={routes:Object.keys(spec.paths),catalogProposals:catalog.filter(e=>!e.slug.startsWith('load-')).length,
    reservation:{id:hold.id,status:hold.status,expiresAt:hold.expiresAt,quantity:hold.quantity},
    simulated:true,orderId:paid.order.id,totalCents:paid.order.totalCents,tickets:paid.tickets.map(t=>t.id),
    admission:first.admitted,repeatedAdmission:repeat.admitted,idempotent:true};
  if(process.env.AFORO_SMOKE_OUTPUT)writeFileSync(process.env.AFORO_SMOKE_OUTPUT,JSON.stringify(evidence,null,2));
  console.log(JSON.stringify(evidence,null,2));
}
run().catch(e=>{console.error(e);process.exit(1);});
