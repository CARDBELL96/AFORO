const { channel } = require('node:diagnostics_channel');
const { appendFileSync } = require('node:fs');
const { monitorEventLoopDelay, performance } = require('node:perf_hooks');

const output=process.env.AFORO_LAB_TELEMETRY;
if (output) {
  const { Pool, Client }=require('pg');
  const delay=monitorEventLoopDelay({resolution:20});
  delay.enable();
  let previous=performance.now(), cpu=process.cpuUsage(), active=0, complete=0, maxActive=0;
  const connections=new WeakSet();
  let distinctSockets=0;
  const pools=new Set();
  const pg={acquisitions:0,acquisitionMs:0,acquisitionMaxMs:0,queries:0,queryMs:0,queryMaxMs:0,errors:{}};
  function timed(prototype,method,observe) {
    const original=prototype[method];
    prototype[method]=function(...args) {
      const started=performance.now();
      const observeOnce=error=>observe(this,performance.now()-started,error);
      const callbackIndex=args.findLastIndex(arg=>typeof arg==='function');
      if(callbackIndex>=0) {
        const callback=args[callbackIndex];
        args[callbackIndex]=function(error,...values) {
          observeOnce(error);
          return callback.call(this,error,...values);
        };
      }
      let result;
      try { result=original.apply(this,args); }
      catch(error){observeOnce(error);throw error;}
      if(callbackIndex<0 && result && typeof result.then==='function')
        return result.then(value=>{observeOnce();return value;},error=>{observeOnce(error);throw error;});
      return result;
    };
  }
  function recordError(error) {
    if (!error) return;
    const code=typeof error.code==='string' && /^[A-Z0-9_]{1,24}$/.test(error.code)?error.code:
      /timeout|timed out/i.test(error.message||'')?'TIMEOUT':'UNCLASSIFIED';
    pg.errors[code]=(pg.errors[code]||0)+1;
  }
  timed(Pool.prototype,'connect',(pool,ms,error)=>{
    pools.add(pool);pg.acquisitions++;pg.acquisitionMs+=ms;
    pg.acquisitionMaxMs=Math.max(pg.acquisitionMaxMs,ms);recordError(error);
  });
  timed(Client.prototype,'query',(_client,ms,error)=>{
    pg.queries++;pg.queryMs+=ms;pg.queryMaxMs=Math.max(pg.queryMaxMs,ms);recordError(error);
  });
  channel('http.server.request.start').subscribe(({request,response})=>{
    if (!connections.has(request.socket)) { connections.add(request.socket); distinctSockets++; }
    active++;
    maxActive=Math.max(active,maxActive);
    response.once('close',()=>{active--;complete++;});
  });
  setInterval(()=>{
    const now=performance.now(), usage=process.cpuUsage(cpu), elapsed=now-previous;
    cpu=process.cpuUsage();previous=now;
    const data={time:new Date().toISOString(),pid:process.pid,port:Number(process.env.PORT),
      elapsedMs:elapsed,cpuPercent:100*(usage.user+usage.system)/(elapsed*1000),
      ...process.memoryUsage(),lagP95Ms:delay.percentile(95)/1e6,active,maxActive,complete,distinctSockets,pg,
      pools:[...pools].map(pool=>({total:pool.totalCount,idle:pool.idleCount,waiting:pool.waitingCount,max:pool.options.max}))};
    appendFileSync(output,JSON.stringify(data)+'\n');
    delay.reset();maxActive=active;
    Object.assign(pg,{acquisitions:0,acquisitionMs:0,acquisitionMaxMs:0,queries:0,queryMs:0,queryMaxMs:0,errors:{}});
  },2000).unref();
}
