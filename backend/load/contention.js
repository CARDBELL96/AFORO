import http from 'k6/http';
import { sleep } from 'k6';
import exec from 'k6/execution';
import { Counter, Trend } from 'k6/metrics';

const vuCount=Number(__ENV.VUS || 50);
const port=Number(__ENV.AFORO_PORT||4310);
if (![4310,4371,4372,4381,4382].includes(port)) throw new Error('Puerto local no admitido.');
const endpoint='http://127.0.0.1:'+port+'/api/v1';
const prepared=__ENV.SESSION_MODE==='prepared';
const pacingMs=Number(__ENV.PACING_MS||0);
if (!Number.isInteger(pacingMs) || pacingMs<0 || pacingMs>20) throw new Error('Pacing fuera de rango.');
const eventId=__ENV.EVENT_ID;
const accepted=new Counter('reservas_exitosas');
const business=new Counter('rechazos_aforo');
const errors=new Counter('errores_tecnicos');
const reservation=new Trend('latencia_reserva',true);
const refused=new Counter('conexiones_rechazadas');
const sessionLatency=new Trend('latencia_sesion',true);
const noUpstream=new Counter('proxy_sin_instancia');
const upstreamError=new Counter('proxy_error_upstream');
const sessionFailures=new Counter('fallos_sesion');
function recordTransport(response) {
  refused.add(response.error_code===1212?1:0);
  noUpstream.add(response.headers['X-Aforo-Lab-Failure']==='no-upstream'?1:0);
  upstreamError.add(response.headers['X-Aforo-Lab-Failure']==='upstream-error'?1:0);
}
export const options={
  scenarios:{contention:{executor:'per-vu-iterations',vus:vuCount,iterations:1,maxDuration:'90s'}},
  summaryTrendStats:['avg','med','p(95)','p(99)','max'],
  thresholds:{errores_tecnicos:['count==0']},
};
function sessionToken() {
  const session=http.post(endpoint+'/identity/demo-session',JSON.stringify({role:'FAN'}),{headers:{'Content-Type':'application/json'}});
  sessionLatency.add(session.timings.duration,{mode:prepared?'prepared':'concurrent'});
  recordTransport(session);
  sessionFailures.add(session.status===200?0:1);
  if (session.status!==200) {
    errors.add(1,{phase:'session',status:String(session.status)});
    return null;
  }
  return session.json('token');
}
export function setup() {
  if (!prepared) return null;
  return Array.from({length:vuCount},()=>{
    const token=sessionToken();
    if (!token) throw new Error('No se pudo preparar una sesión DEMO.');
    return token;
  });
}
export default function (tokens) {
  if (pacingMs) sleep((exec.vu.idInTest-1)*pacingMs/1000);
  const token=prepared?tokens[exec.vu.idInTest-1]:sessionToken();
  if (!token) return;
  const result=http.post(endpoint+'/reservations',JSON.stringify({eventId,sectorId:'general',quantity:1}),{
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,
      'Idempotency-Key':'load-'+exec.vu.idInTest}
  });
  reservation.add(result.timings.duration);
  accepted.add(result.status===200?1:0);
  const full=result.status===409 && result.json('error.code')==='SECTOR_CAPACITY_EXCEEDED';
  business.add(full?1:0);
  recordTransport(result);
  errors.add(full||result.status===200?0:1,{phase:'reservation',status:String(result.status)});
}
