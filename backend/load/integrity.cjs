const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {writeFileSync} = require('node:fs');
const {join} = require('node:path');
const {Pool} = require('pg');
const url = new URL(process.env.DATABASE_URL || 'postgres://invalid');
if (url.origin !== 'null' || url.hostname !== '127.0.0.1' || url.port !== '57432' ||
    url.pathname !== '/aforo_performance_test' || url.search || url.hash) throw new Error('Base de laboratorio requerida.');
const db = new Pool({connectionString: url.href});
const port=Number(process.env.AFORO_LAB_BASE||4371);
if (![4371,4381].includes(port)) throw new Error('Puerto de laboratorio inválido.');
const base = 'http://127.0.0.1:'+port+'/api/v1';
const attempts=Number(process.env.AFORO_LAB_ATTEMPTS||50);
if (![50,100].includes(attempts)) throw new Error('Usa una tanda de 50 o 100 intentos.');
const replicas = new Set();
async function post(path, body, token, key) {
  const headers = {'Content-Type':'application/json'};
  if (token) headers.Authorization = 'Bearer '+token;
  if (key) headers['Idempotency-Key'] = key;
  const response = await fetch(base+path, {method:'POST', headers, body:JSON.stringify(body), signal:AbortSignal.timeout(15000)});
  replicas.add(response.headers.get('x-aforo-lab-replica'));
  assert.equal(response.status, 200, path + ' HTTP ' + response.status);
  return response.json();
}
async function main() {
  const id = 'load-integrity-'+randomUUID();
  await db.query('INSERT INTO catalog_events(id,slug,title) VALUES ($1,$1,$2)',[id,'Integridad concurrente']);
  await db.query("INSERT INTO catalog_sectors(event_id,id,name,price_cents) VALUES ($1,'general','General',100)",[id]);
  await db.query("INSERT INTO sector_inventory(event_id,sector_id,capacity) VALUES ($1,'general',2)",[id]);
  const buyer = await post('/identity/demo-session',{role:'FAN'});
  const operator = await post('/identity/demo-session',{role:'GATE_OPERATOR',operatorKey:process.env.AFORO_OPERATOR_KEY});
  const hold = await post('/reservations',{eventId:id,sectorId:'general',quantity:2},buyer.token,randomUUID());
  const key = randomUUID();
  const payments = await Promise.all(Array.from({length:attempts}, () =>
    post('/payments/demo',{reservationId:hold.id,method:'card'},buyer.token,key)));
  const order = payments[0].order;
  const [first,second] = payments[0].tickets;
  const orders = new Set(payments.map(payment => payment.order.id));
  const scans = await Promise.all(Array.from({length:attempts}, () =>
    post('/access/validate-entry',{token:first.token,attemptId:randomUUID()},operator.token))
    .concat(post('/access/validate-entry',{token:second.token,attemptId:randomUUID()},operator.token)));
  const {rows:[sql]} = await db.query(`SELECT
    (SELECT count(*)::integer FROM payments WHERE reservation_id=$1) AS orders,
    (SELECT count(*)::integer FROM tickets WHERE order_id=$2) AS tickets,
    (SELECT count(*)::integer FROM access_admissions WHERE ticket_id IN ($3,$4)) AS admissions,
    (SELECT sold_count FROM sector_inventory WHERE event_id=$5) AS sold`,[hold.id,order.id,first.id,second.id,id]);
  const record = {paymentRequests:attempts,distinctOrders:orders.size,sameQrAttempts:attempts,
    sameQrAdmitted:scans.slice(0,attempts).filter(item => item.admitted).length,
    otherQrAdmitted:scans[attempts].admitted,replicas:[...replicas],sql};
  writeFileSync(join(process.env.AFORO_K6_OUTPUT,'integrity.json'), JSON.stringify(record,null,2));
  assert.equal(record.distinctOrders,1);
  assert.equal(record.sameQrAdmitted,1);
  assert.equal(record.otherQrAdmitted,true);
  assert.equal(replicas.size,2);
  assert.deepEqual(sql,{orders:1,tickets:2,admissions:2,sold:2});
  console.log(JSON.stringify(record));
}
main().catch(error => { console.error(error.message); process.exitCode=1; }).finally(() => db.end());

