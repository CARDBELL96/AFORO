const http=require('node:http');
const {performance}=require('node:perf_hooks');
async function main() {
  const results=[];
  for(let i=1;i<=3;i++) {
    let accepted=0;
    const server=http.createServer((_request,response)=>response.writeHead(204).end());
    server.on('connection',()=>accepted++);
    await new Promise(resolve=>server.listen(0,'127.0.0.1',4096,resolve));
    const start=performance.now();
    const requests=await Promise.all(Array.from({length:500},()=>new Promise(resolve=>{
      const request=http.get({hostname:'127.0.0.1',port:server.address().port,agent:false,timeout:5000},res=>{
        res.resume();res.on('end',()=>resolve(res.statusCode));
      });
      request.once('timeout',()=>request.destroy(new Error('timeout')));
      request.once('error',error=>resolve(error.code||error.message));
    })));
    const byStatus={};
    for(const result of requests) byStatus[result]=(byStatus[result]||0)+1;
    results.push({iteration:i,accepted,elapsedMs:Math.round(performance.now()-start),byStatus});
    await new Promise(resolve=>server.close(resolve));
  }
  console.log(JSON.stringify({platform:process.platform,node:process.version,results},null,2));
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
