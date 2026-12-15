import http from 'k6/http';
import { sleep } from 'k6';

const vus = Number(__ENV.VUS || 50);
const scenario = __ENV.PROFILE || 'normal';
const port=Number(__ENV.AFORO_PORT||4371);
if (![4371,4381].includes(port)) throw new Error('Puerto de lectura inválido.');
const rate=Number(__ENV.RATE||100);
if (!Number.isInteger(rate) || rate<1 || rate>500) throw new Error('Tasa fuera de rango.');
const profiles = {
  normal: [{ duration: '1m', target: vus }],
  stress: [{ duration: '1m', target: vus }, { duration: '2m', target: vus }, { duration: '30s', target: 0 }],
  spike: [{ duration: '5s', target: vus }, { duration: '30s', target: vus }, { duration: '5s', target: 0 }],
  soak: [{ duration: '1m', target: vus }, { duration: '30m', target: vus }, { duration: '1m', target: 0 }],
  chaos: [{ duration: '2s', target: vus }, { duration: '70s', target: vus }, { duration: '2s', target: 0 }],
};
if ((!profiles[scenario] && scenario!=='arrival') || !Number.isInteger(vus) || vus < 1 || vus > 2500) throw new Error('Perfil o VU inválidos');
export const options = {
  ...(scenario === 'arrival'
    ? { scenarios:{arrival:{executor:'constant-arrival-rate',rate,timeUnit:'1s',duration:'30s',preAllocatedVUs:Math.min(20,vus),maxVUs:vus}}}
    : scenario === 'normal' ? { vus, duration: '1m' } : { stages: profiles[scenario] }),
  summaryTrendStats: ['med', 'p(95)', 'p(99)', 'max'],
  thresholds: {
    http_req_failed: ['rate<0.01'],
    ...(scenario==='arrival'?{dropped_iterations:['count==0']}:{}),
    ...(scenario === 'normal' && vus === 50 ? { http_req_duration: ['p(95)<500'] } : {}),
  },
};
export default function () {
  http.get('http://127.0.0.1:'+port+'/api/v1/catalog/events', { timeout: '5s' });
  if (scenario!=='arrival') sleep(1);
}
