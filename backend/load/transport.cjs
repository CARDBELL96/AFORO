const http=require('node:http');
const {spawn}=require('node:child_process');
const {mkdirSync,writeFileSync}=require('node:fs');
const {resolve}=require('node:path');
const output=resolve(process.env.AFORO_K6_OUTPUT||'./load/transport-results');
mkdirSync(output,{recursive:true});
const server=http.createServer((_request,response)=>response.writeHead(204).end());
let accepted=0;
server.on('connection',()=>accepted++);
async function main() {
  await new Promise((resolve,reject)=>{
    server.once('error',reject);
    server.listen(4390,'127.0.0.1',4096,resolve);
  });
  const results=[];
  for(let iteration=1;iteration<=3;iteration++){
    const previous=accepted;
    const paced=process.env.AFORO_LAB_TRANSPORT_PACED==='1';
    const child=spawn(process.env.K6_BIN||'k6',['run','--summary-export',resolve(output,'transport-'+iteration+'.json'),
      '-e','PACED='+(paced?'1':'0'),'load/transport.js'],
      {stdio:'inherit',windowsHide:true});
    const status=await new Promise((resolve,reject)=>{
      child.once('error',reject);child.once('exit',code=>resolve(code??1));
    });
    results.push({iteration,status,paced,socketsAccepted:accepted-previous});
    writeFileSync(resolve(output,'runs.json'),JSON.stringify(results,null,2));
  }
  process.exitCode=results.some(row=>row.status!==0)?1:0;
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>server.close());
