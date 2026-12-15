import http from 'k6/http';
import {sleep, check} from 'k6';
import { uuid } from './uuid.js';
import { SharedArray } from 'k6/data';
const eventId=__ENV.LAB_EXPIRY_EVENT;
if(!/^load-026-expiry-[a-f0-9-]{36}$/.test(eventId))throw new Error('Evento exclusivo de laboratorio requerido.');
const users=new SharedArray('members',()=>JSON.parse(open('/fixtures/users.json')).buyers.slice(0,2));
export const options={scenarios:{expiry:{executor:'shared-iterations',vus:1,iterations:1,maxDuration:'11m'}},thresholds:{checks:['rate==1']}};
function hold(person,key,timeout='20s'){
 const headers={Cookie:'aforo_session='+person.token,'Idempotency-Key':key,'Content-Type':'application/json',Origin:'http://localhost:4310'};
 return http.post('http://api-b:4310/api/v1/reservations/hold',JSON.stringify({eventId,sectorId:'general',quantity:1}),{headers,timeout,redirects:0});
}
export default function(){
 const key='expiry-'+uuid();
 const started=Date.now();
 const first=hold(users[0],key,'1ms');
 const retried=hold(users[0],key);
 if(!check(retried,{'reintento aceptado':response=>response.status===200}))return;
 const deadline=Date.parse(retried.json('expiresAt'));
 const id=retried.json('id');
 check(deadline,{'TTL próximo a 600 s':value=>value-started>=580000 && value-started<=615000});
 const contended=hold(users[1],'other-'+uuid());
 check(contended,{'ocupada antes del vencimiento':response=>response.status===409});
 sleep(Math.max(0,(deadline-Date.now())/1000)+3);
 const replay=hold(users[0],key);
 check(replay,{'misma reserva expirada':response=>response.status===200&&response.json('id')===id&&response.json('status')==='EXPIRED'});
 check(hold(users[1],'released-'+uuid()),{'nuevo comprador obtiene el cupo vencido':response=>response.status===200});
 console.log(JSON.stringify({initialStatus:first.status,firstRetryStatus:retried.status,elapsedMs:Date.now()-started,expiredStatus:replay.status}));
}
