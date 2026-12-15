import http from 'k6/http';
import exec from 'k6/execution';
import {sleep} from 'k6';
import {uuid} from './uuid.js';
import {SharedArray} from 'k6/data';
import {Counter,Trend} from 'k6/metrics';

const test=__ENV.CASE;
if(!['hundred','last','pay','sameqr','different'].includes(test)) throw new Error('Caso de laboratorio desconocido.');
const vus=['hundred','last','sameqr'].includes(test)?5000:1000;
const scaled=__ENV.RACE_PROFILE==='scaled';
const endpoint=`http://${scaled?'proxy-c':'api-b'}:4310/api/v1`;
const files=new SharedArray('members',()=>JSON.parse(open('/fixtures/users.json')).buyers);
const ids=JSON.parse(open(scaled?'/fixtures/events-scaled.json':'/fixtures/events.json'));
const allowed=new Counter('responses_accepted');
const denied=new Counter('responses_expected_rejection');
const technical=new Counter('technical');
const rateLimited=new Counter('rate_limited');
const statusCodes=new Counter('race_http_status');
const barrier=new Trend('barrier_delay_ms',true);
const expected={hundred:100,last:1,pay:1000,sameqr:1,different:1000}[test];
const statusThresholds=Object.fromEntries([0,200,400,401,403,404,409,429,500,502,503,504]
  .map(status=>[`race_http_status{status:${status}}`,['count>=0']]));
export const options={setupTimeout:'8m',scenarios:{barrier:{executor:'per-vu-iterations',vus,iterations:1,maxDuration:'120s'}},
  summaryTrendStats:['min','med','p(90)','p(95)','p(99)','max'], thresholds:{
    ...statusThresholds,rate_limited:['count==0'],technical:['count==0'],
    responses_accepted:['count=='+expected],responses_expected_rejection:['count=='+(vus-expected)]}};
function post(path,body,{token,key,bearer}={}){
  const headers={'Content-Type':'application/json',Origin:'http://localhost:4310'};
  if(token)headers.Cookie='aforo_session='+token;
  if(key)headers['Idempotency-Key']=key;
  if(bearer)headers.Authorization='Bearer '+bearer;
  return http.post(endpoint+path,JSON.stringify(body),{headers,tags:{name:path},timeout:'30s',redirects:0});
}
function okay(response,label){
  if(response.status!==200)throw new Error(label+' HTTP '+response.status);
  return response.json();
}
function createOrder(eventId,index,units){
  const token=files[index].token;
  const hold=okay(post('/reservations/hold',{eventId,sectorId:'general',quantity:units},
    {token,key:'setup-hold-'+uuid()}),'reserva de preparación');
  return {reservationId:hold.id,token,key:'setup-pay-'+uuid()};
}
export function setup(){
  if(test==='hundred'||test==='last')return {start:Date.now()+8000,eventId:ids[test]};
  if(test==='pay') return {...createOrder(ids[test],0,4),start:Date.now()+8000};
  const operator=okay(post('/identity/demo-session',{role:'GATE_OPERATOR',operatorKey:'lab-fixture-026-operator-only-local-0002'}),'operador').token;
  const tickets=[];
  for(let i=0;i<(test==='different'?250:1);i++){
    const order=createOrder(ids[test],i,4);
    const result=okay(post('/payments/demo',{reservationId:order.reservationId,method:'card'},order),'emisión de preparación');
    tickets.push(...result.tickets.map(ticket=>ticket.token));
  }
  return {operator,tickets,start:Date.now()+8000};
}
export default function(data){
  const index=exec.vu.idInTest-1;
  const wait=(data.start-Date.now())/1000;
  if(wait>0)sleep(wait);
  barrier.add(Math.max(0,Date.now()-data.start));
  let response,accepted=false,expectedRejection=false;
  if(test==='hundred'||test==='last'){
    response=post('/reservations/hold',{eventId:data.eventId,sectorId:'general',quantity:1},
      {token:files[index].token,key:'race-'+uuid()});
    accepted=response.status===200;
    expectedRejection=response.status===409&&response.json('error.code')==='SECTOR_CAPACITY_EXCEEDED';
  }else if(test==='pay'){
    response=post('/payments/demo',{reservationId:data.reservationId,method:'card'},data);
    accepted=response.status===200;
  }else{
    response=post('/access/validate-entry',{token:data.tickets[test==='different'?index:0],attemptId:uuid()},{bearer:data.operator});
    accepted=response.status===200&&response.json('admitted')===true;
    expectedRejection=response.status===200&&response.json('admitted')===false;
  }
  statusCodes.add(1,{status:String(response.status)});
  allowed.add(accepted?1:0);
  denied.add(expectedRejection?1:0);
  rateLimited.add(response.status===429?1:0);
  technical.add(accepted||expectedRejection||response.status===429?0:1,{status:String(response.status)});
}
export function teardown(data){
  if(test!=='pay')return;
  const request=token=>http.get(endpoint+'/tickets/mine',{headers:{Cookie:'aforo_session='+token},timeout:'10s',redirects:0});
  const owner=request(data.token);
  const other=request(files[1].token);
  let valid=owner.status===200&&other.status===200;
  if(valid){
    const issued=new Set(owner.json().filter(item=>item.eventId===ids.pay).map(item=>item.id));
    valid=issued.size===4&&!other.json().some(item=>issued.has(item.id));
  }
  technical.add(valid?0:1,{status:'wallet-isolation'});
}
export function handleSummary(data){
  return {stdout:JSON.stringify({test,vus,expected,accepted:data.metrics.responses_accepted?.values,
    rejected:data.metrics.responses_expected_rejection?.values,technical:data.metrics.technical?.values,
    rateLimited:data.metrics.rate_limited?.values,
    statuses:Object.fromEntries(Object.entries(data.metrics).filter(([key])=>key.startsWith('race_http_status{'))
      .map(([key,metric])=>[key.slice('race_http_status{status:'.length,-1),metric.values.count])),
    barrier:data.metrics.barrier_delay_ms?.values},null,2)+'\n',
    [`/evidence/integrity-${scaled?'c-':''}${test}.json`]:JSON.stringify(data,null,2)};
}
