import http from 'k6/http';
import exec from 'k6/execution';
import { Counter, Trend } from 'k6/metrics';

const vuCount=Number(__ENV.VUS || 50);
const endpoint='http://127.0.0.1:'+(__ENV.AFORO_PORT||4310)+'/api/v1';
const eventId=__ENV.EVENT_ID;
const accepted=new Counter('reservas_exitosas');
const business=new Counter('rechazos_aforo');
const errors=new Counter('errores_tecnicos');
const reservation=new Trend('latencia_reserva',true);
export const options={
  scenarios:{contention:{executor:'per-vu-iterations',vus:vuCount,iterations:1,maxDuration:'90s'}},
  summaryTrendStats:['avg','med','p(95)','p(99)','max'],
  thresholds:{errores_tecnicos:['count==0']},
};
export default function () {
  const session=http.post(endpoint+'/identity/demo-session',JSON.stringify({role:'FAN'}),{headers:{'Content-Type':'application/json'}});
  if (session.status!==200) {errors.add(1);return;}
  const result=http.post(endpoint+'/reservations',JSON.stringify({eventId,sectorId:'general',quantity:1}),{
    headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.json('token'),
      'Idempotency-Key':'load-'+exec.vu.idInTest}
  });
  reservation.add(result.timings.duration);
  accepted.add(result.status===200?1:0);
  const full=result.status===409 && result.json('error.code')==='SECTOR_CAPACITY_EXCEEDED';
  business.add(full?1:0);
  errors.add(full||result.status===200?0:1);
}
