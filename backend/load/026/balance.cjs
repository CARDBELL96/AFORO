const http=require('node:http');
const hosts=['api-c1','api-c2'];
const agent=new http.Agent({keepAlive:true,maxFreeSockets:64});
let turn=0;
const server=http.createServer((req,res)=>{
  const host=hosts[turn++%hosts.length];
  const upstream=http.request({host,port:4310,path:req.url,method:req.method,headers:req.headers,agent,timeout:15000},reply=>{
    const headers={...reply.headers,'x-aforo-lab-upstream':host};
    if(process.env.AFORO_LAB_PHASE==='027')headers['x-aforo-lab-phase']='027';
    res.writeHead(reply.statusCode,headers);
    reply.pipe(res);
  });
  upstream.once('timeout',()=>upstream.destroy());
  upstream.once('error',()=>{
    if(res.headersSent){res.destroy();return;}
    res.writeHead(502,{'Content-Type':'application/json'}).end('{"error":{"code":"LAB_UPSTREAM_FAILURE"}}');
  });
  req.once('aborted',()=>upstream.destroy());
  req.pipe(upstream);
});
server.listen(4310,'0.0.0.0',4096);
