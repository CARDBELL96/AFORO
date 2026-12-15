import http from 'k6/http';
import { sleep } from 'k6';
import exec from 'k6/execution';
import { Counter } from 'k6/metrics';
const refused=new Counter('tcp_refused');
const errors=new Counter('technical');
export const options={
  scenarios:{burst:{executor:'per-vu-iterations',vus:500,iterations:1,maxDuration:'15s'}},
  summaryTrendStats:['med','p(95)','p(99)'],
  thresholds:{technical:['count==0']},
};
export default function () {
  if (__ENV.PACED==='1') sleep((exec.vu.idInTest-1)*0.004);
  const response=http.get('http://127.0.0.1:4390/',{timeout:'5s'});
  refused.add(response.error_code===1212?1:0);
  errors.add(response.status===204?0:1);
}
