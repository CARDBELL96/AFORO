import http from 'k6/http';
import exec from 'k6/execution';
import { sleep, check } from 'k6';
import { SharedArray } from 'k6/data';
import { Counter, Trend, Rate } from 'k6/metrics';

const target=__ENV.TARGET;
const trial027=__ENV.AFORO_LAB_PHASE==='027';
const tunnel=trial027&&target==='tunnel';
if(!tunnel&&!['api-a','api-b','proxy-c'].includes(target)) throw new Error('Solo destinos del laboratorio AFORO.');
const base=tunnel?'http://127.0.0.1:44327/api/v1':'http://'+target+':4310/api/v1';
const mode=__ENV.MODE||'closed';
const count=Number(__ENV.VUS||10);
const duration=__ENV.DURATION||'15s';
const pace=Number(__ENV.PACE_SEC||2);
const spread=Number(__ENV.START_SPREAD_SEC||0);
const startupWindow=trial027?Number(__ENV.AFORO_LAB_STARTUP_SEC||0):0;
if(!Number.isInteger(pace)||pace<1||pace>40||!Number.isInteger(spread)||spread<0||spread>60)
  throw new Error('Ritmo fuera de rango.');
const parts=/^(?:(\d+)m)?(?:(\d+)s)?$/.exec(duration);
const seconds=parts?Number(parts[1]||0)*60+Number(parts[2]||0):0;
if(!Number.isInteger(count)||count<1||count>5000||seconds<1||seconds>2100 ||
   !Number.isInteger(startupWindow)||startupWindow<0||startupWindow>=seconds||
   !/^[a-z][a-z0-9-]{1,64}$/.test(__ENV.RUN_ID||''))
  throw new Error('Parámetros fuera del laboratorio.');
const fixturePath=__ENV.AFORO_LAB_FIXTURES||'/fixtures/users.json';
const buyers=new SharedArray('buyers',()=>JSON.parse(open(fixturePath)).buyers);
const fixtures=new SharedArray('staff',()=>{
  const {organizer,operator,password}=JSON.parse(open(fixturePath));
  return [{organizer,operator,password}];
});
const technical=new Rate('technical');
const commercial=new Counter('commercial');
const paid=new Counter('demo_payments_ok');
const rateLimits=new Counter('rate_limits');
const statuses=new Counter('http_status');
const read=new Trend('read_ms',true);
const write=new Trend('transaction_ms',true);
const steadyRead=new Trend('steady_read_ms',true);
const steadyWrite=new Trend('steady_transaction_ms',true);
const steadyErrors=new Rate('steady_technical');
const steadyRequests=new Counter('steady_requests');
const scenario=mode==='arrival'
  ? {executor:'constant-arrival-rate',rate:count,timeUnit:'1s',duration,preAllocatedVUs:150,maxVUs:5000}
  : mode==='spike'
    ? {executor:'ramping-vus',startVUs:10,stages:[{duration:'5s',target:5000},{duration,target:5000},{duration:'5s',target:10}]}
    : {executor:'constant-vus',vus:count,duration,gracefulStop:'20s'};
const routes=['catalog-setup','catalog-published','catalog-cache','availability','login','profile','hold','payment','wallet','studio','access'];
const routeMetrics=Object.fromEntries(routes.flatMap(name=>[
  [`http_req_duration{name:${name}}`,['max>=0']], [`http_reqs{name:${name}}`,['count>=0']],
]));
export const options={scenarios:{traffic:scenario},setupTimeout:'90s',discardResponseBodies:true,
  summaryTrendStats:['min','med','p(90)','p(95)','p(99)','max'],
  thresholds:{...routeMetrics,technical:[{threshold:'rate<0.30',abortOnFail:true,delayAbortEval:'15s'},...(trial027&&!startupWindow?['rate<0.01']:[])],
    ...(startupWindow?{steady_read_ms:['p(95)<500'],steady_transaction_ms:['p(95)<1000'],steady_technical:['rate<0.01'],
      steady_requests:['count>0']}:{read_ms:['p(95)<500'],transaction_ms:['p(95)<1000']}),dropped_iterations:['count==0']}};
function call(path,name,{method='GET',body,token,key,parse=false,transaction=false,allow=[]}={}) {
  const elapsed=startupWindow>0&&name!=='catalog-setup'?(Date.now()-exec.scenario.startTime)/1000:0;
  const steady=startupWindow>0&&elapsed>=startupWindow&&elapsed<seconds;
  const headers={Origin:'http://localhost:4310'};
  if(token) headers.Cookie='aforo_session='+token;
  if(key) headers['Idempotency-Key']=key;
  if(body) headers['Content-Type']='application/json';
  const result=http.request(method,base+path,body?JSON.stringify(body):null,{headers,tags:{name},
    redirects:0,timeout:'12s',responseType:parse?'text':'none',responseCallback:http.expectedStatuses(200,...allow)});
  statuses.add(1,{endpoint:name,status:String(result.status)});
  const permitted=result.status===200||allow.includes(result.status);
  technical.add(!permitted,{endpoint:name});
  if (result.status===429) rateLimits.add(1,{endpoint:name});
  else if (permitted && result.status!==200) commercial.add(1,{endpoint:name});
  (transaction?write:read).add(result.timings.duration,{endpoint:name,status:String(result.status)});
  if(steady){
    steadyRequests.add(1);
    steadyErrors.add(!permitted);
    (transaction?steadyWrite:steadyRead).add(result.timings.duration);
  }
  return result;
}
export function setup(){
  if(trial027){
    const probe=http.get(base.replace(/\/api\/v1$/,'/health'),{timeout:'5s',redirects:0});
    if(probe.status!==200||probe.headers['X-Aforo-Lab-Phase']!=='027')throw new Error('El destino no confirmó la fase 027.');
  }
  const result=call('/catalog/published','catalog-setup',{parse:true});
  const events=result.status===200?result.json():[];
  if(events.length!==200) throw new Error('Se esperaban 200 eventos del laboratorio.');
  if(__ENV.START_AT_MS){
    const ahead=Number(__ENV.START_AT_MS)-Date.now();
    if(!Number.isFinite(ahead)||ahead<0||ahead>75_000)throw new Error('Barrera de inicio inválida.');
    sleep(ahead/1000);
  }
  return events.map(e=>({id:e.id,text:[e.title,e.artist,e.venue.city].join(' ').toLowerCase(),sectors:e.sectors.filter(s=>s.capacity>0).map(s=>s.id)}));
}
export default function(events){
  if(spread && exec.vu.iterationInScenario===0) sleep((exec.vu.idInTest%1000)*spread/1000);
  const f=fixtures[0], buyer=buyers[(exec.vu.idInTest-1)%5000];
  const key=`lab${trial027?'027':'026'}-${__ENV.RUN_ID}-${exec.vu.idInTest}-${exec.vu.iterationInScenario}`;
  const event=events[(exec.vu.idInTest+exec.vu.iterationInScenario)%events.length];
  const slot=(exec.vu.idInTest*37+exec.vu.iterationInScenario*13)%100;
  const body={eventId:event.id,sectorId:event.sectors[0],quantity:1};
  const token=buyer.token;
  if(slot<40){
    const published=exec.vu.iterationInScenario===0||exec.vu.iterationInScenario%12===0;
    call(published?'/catalog/published':'/catalog/events',published?'catalog-published':'catalog-cache');
  }else if(slot<60){
    // La búsqueda real de Web opera sobre la proyección ya descargada.
    check(events.some(item=>item.text.includes(event.text.split(' ')[0])),{'filtro de catálogo local':Boolean});
  }else if(slot<75&&body.sectorId){
    call('/reservations/quote','availability',{method:'POST',body,token,allow:[409]});
  }else if(slot<85){
    if(exec.vu.iterationInScenario===0 && exec.vu.idInTest%23===0)
      call('/identity/login','login',{method:'POST',body:{email:buyer.email,password:f.password},allow:[429]});
    call('/identity/profile','profile',{token});
  }else if(slot<95&&body.sectorId){
    const hold=call('/reservations/hold','hold',{method:'POST',body,key,token,parse:true,transaction:true,allow:[409]});
    if(hold.status===200){
      const payment=call('/payments/demo','payment',{method:'POST',body:{reservationId:hold.json('id'),method:'card'},
        key:key+'-pay',token,transaction:true});
      paid.add(payment.status===200?1:0);
    }
  }else if(slot<98){
    call('/tickets/mine','wallet',{token});
  }else if(slot===98){
    call('/studio/organizations','studio',{token:f.organizer.token});
  }else if(slot===99){
    call('/gate/assignments','access',{token:f.operator.token});
  }
  if(mode!=='arrival') sleep(pace+(exec.vu.idInTest%10)/10);
}
export function handleSummary(data){
  return {stdout:JSON.stringify({pace,spread,durationMs:data.state.testRunDurationMs,http:data.metrics.http_reqs?.values,
    failures:data.metrics.technical?.values,paymentsOk:data.metrics.demo_payments_ok?.values,
    read:data.metrics.read_ms?.values,write:data.metrics.transaction_ms?.values},null,2)+'\n',
    ['/evidence/'+__ENV.RUN_ID+'.json']:JSON.stringify(data,null,2)};
}
