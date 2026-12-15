const http = require('node:http');
let next = 0;
const replicas = Number(process.env.AFORO_LAB_REPLICAS || 2);
if (!Number.isInteger(replicas) || replicas < 1 || replicas > 5) throw new Error('Réplicas fuera de rango.');
const base = Number(process.env.AFORO_LAB_BASE || 4371);
if (![4371,4381].includes(base)) throw new Error('Puerto de laboratorio inválido.');
const upstreamTimeout = Number(process.env.AFORO_LAB_PROXY_TIMEOUT_MS || 5000);
if (!Number.isInteger(upstreamTimeout) || upstreamTimeout < 1000 || upstreamTimeout > 30000)
  throw new Error('Plazo del proxy fuera de rango.');
const ports = Array.from({ length: replicas }, (_, index) => base + 1 + index);
const failureLimit=Number(process.env.AFORO_LAB_PROBE_FAILURES||1);
if (![1,2].includes(failureLimit)) throw new Error('Umbral de sondas inválido.');
const inFlightLimit=Number(process.env.AFORO_LAB_INFLIGHT_LIMIT||0);
if (!Number.isInteger(inFlightLimit) || inFlightLimit<0 || inFlightLimit>100) throw new Error('Límite de concurrencia inválido.');
const inFlight=new Map();
const pending=[];
const agent = new http.Agent({ keepAlive: true, maxFreeSockets: 32 });
const hopHeaders = new Set(['connection','keep-alive','proxy-authenticate','proxy-authorization','te','trailer','transfer-encoding','upgrade']);
function forward(headers) {
  const nominated=String(headers.connection||'').toLowerCase().split(',').map(value=>value.trim());
  return Object.fromEntries(Object.entries(headers).filter(([name])=>!hopHeaders.has(name) && !nominated.includes(name)));
}
const healthy = new Set();
const failures = new Map();
function updateHealth(port,ready) {
  if (ready) {
    failures.delete(port);
    healthy.add(port);
  } else {
    const count=(failures.get(port)||0)+1;
    failures.set(port,count);
    if (count>=failureLimit) healthy.delete(port);
  }
  drain();
}
function takePort() {
  const candidates = ports.filter(port => healthy.has(port));
  const slots=candidates.filter(port=>!inFlightLimit || (inFlight.get(port)||0)<inFlightLimit);
  return slots.length?slots[(next++)%slots.length]:null;
}
function send(port,request,response) {
  inFlight.set(port,(inFlight.get(port)||0)+1);
  response.once('close',()=>{
    inFlight.set(port,inFlight.get(port)-1);
    drain();
  });
  const upstream = http.request({ hostname: '127.0.0.1', port, path: request.url,
    method: request.method, headers: forward(request.headers), timeout: upstreamTimeout, agent }, reply => {
    response.writeHead(reply.statusCode, { ...forward(reply.headers), 'x-aforo-lab-replica': String(port) });
    reply.pipe(response);
  });
  upstream.on('timeout', () => upstream.destroy());
  upstream.on('error', () => {
    if (response.headersSent) response.destroy();
    else response.writeHead(502,{'x-aforo-lab-failure':'upstream-error'}).end();
  });
  request.on('aborted', () => upstream.destroy());
  request.pipe(upstream);
}
function drain() {
  while (pending.length) {
    const port=takePort();
    if (!port) break;
    const entry=pending.shift();
    clearTimeout(entry.timer);
    if (!entry.response.destroyed) send(port,entry.request,entry.response);
  }
}
const server = http.createServer((request, response) => {
  if (!healthy.size) { response.writeHead(503,{'x-aforo-lab-failure':'no-upstream'}).end(); return; }
  const port=takePort();
  if (port) { send(port,request,response); return; }
  const reject=()=>response.writeHead(503,{'x-aforo-lab-failure':'queue-full-or-timeout'}).end();
  if(pending.length>=600) {reject();return;}
  const entry={request,response,timer:null};
  const remove=()=>{
    const index=pending.indexOf(entry);
    if(index<0)return false;
    pending.splice(index,1);
    clearTimeout(entry.timer);
    return true;
  };
  entry.timer=setTimeout(()=>{if(remove())reject();},15000);
  pending.push(entry);
  response.once('close',remove);
});
const probes = setInterval(() => {
  for (const port of ports) {
    const probe = http.get({ hostname: '127.0.0.1', port, path: '/health', timeout: 2000 }, response => {
      updateHealth(port,response.statusCode===200);
      response.resume();
    });
    probe.on('timeout', () => probe.destroy());
    probe.on('error', () => updateHealth(port,false));
  }
}, 2500);
server.on('close', () => { clearInterval(probes); agent.destroy(); });
server.listen(base, '127.0.0.1', 4096);

