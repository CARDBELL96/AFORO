const assert=require('node:assert/strict');
const http=require('node:http');
const {test}=require('node:test');
const {spawn}=require('node:child_process');
const {join}=require('node:path');
const {setTimeout:wait}=require('node:timers/promises');

test('proxy de laboratorio sanea headers, acota la entrega y no reintenta escrituras',async t=>{
  let writes=0;
  let customHeader;
  let inFlight=0, maxInFlight=0;
  const upstream=http.createServer((request,response)=>{
    if(request.url==='/health'){response.writeHead(200).end();return;}
    if(request.url==='/stall'){writes++;return;}
    if(request.url==='/queued'){
      inFlight++;
      maxInFlight=Math.max(maxInFlight,inFlight);
      setTimeout(()=>{inFlight--;response.writeHead(204).end();},120);
      return;
    }
    customHeader=request.headers['x-hop-test'];
    response.writeHead(200,{'Connection':'x-hop-response','X-Hop-Response':'internal'}).end('ok');
  });
  await new Promise((resolve,reject)=>{
    upstream.once('error',reject);
    upstream.listen(4382,'127.0.0.1',resolve);
  });
  const proxy=spawn(process.execPath,[join(__dirname,'proxy.cjs')],{stdio:'ignore',windowsHide:true,env:{
    ...process.env,AFORO_LAB_BASE:'4381',AFORO_LAB_REPLICAS:'1',AFORO_LAB_PROXY_TIMEOUT_MS:'1000',
    AFORO_LAB_PROBE_FAILURES:'1',AFORO_LAB_INFLIGHT_LIMIT:'1',
  }});
  t.after(async()=>{
    proxy.kill();
    upstream.closeAllConnections();
    await new Promise(resolve=>upstream.close(resolve));
  });
  let response;
  for(let attempt=0;attempt<30;attempt++){
    response=await fetch('http://127.0.0.1:4381/health',{signal:AbortSignal.timeout(500)}).catch(()=>null);
    if(response?.ok) break;
    await wait(150);
  }
  assert.ok(response?.ok,'El proxy debe pasar readiness');
  const forward=await new Promise((resolve,reject)=>{
    const request=http.get('http://127.0.0.1:4381/',{
      headers:{Connection:'x-hop-test','X-Hop-Test':'hop'},signal:AbortSignal.timeout(2500),
    },response=>{
      const chunks=[];
      response.on('data',chunk=>chunks.push(chunk));
      response.on('end',()=>resolve({status:response.statusCode,headers:response.headers,text:Buffer.concat(chunks).toString()}));
    });
    request.once('error',reject);
  });
  assert.equal(forward.status,200);
  assert.equal(forward.text,'ok');
  assert.equal(customHeader,undefined);
  assert.equal(forward.headers['x-hop-response'],undefined);
  const queued=await Promise.all(Array.from({length:3},()=>fetch('http://127.0.0.1:4381/queued',{signal:AbortSignal.timeout(2500)})));
  assert.deepEqual(queued.map(result=>result.status),[204,204,204]);
  assert.equal(maxInFlight,1);
  const result=await fetch('http://127.0.0.1:4381/stall',{method:'POST',signal:AbortSignal.timeout(3500)});
  assert.equal(result.status,502);
  assert.equal(result.headers.get('x-aforo-lab-failure'),'upstream-error');
  assert.equal(writes,1);
});
