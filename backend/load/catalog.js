import http from 'k6/http';
import { check } from 'k6';
export const options={
  scenarios:{catalog:{executor:'constant-arrival-rate',rate:100,timeUnit:'1s',duration:'8s',preAllocatedVUs:20,maxVUs:100}},
  summaryTrendStats:['med','p(95)','p(99)'],
  thresholds:{http_req_failed:['rate==0'],dropped_iterations:['count==0']},
};
const endpoint='http://127.0.0.1:'+(__ENV.AFORO_PORT||4310)+'/api/v1/catalog/events';
export default function () {
  const response=http.get(endpoint);
  check(response,{'catálogo completo':r=>r.status===200 && r.json().length===20});
}
