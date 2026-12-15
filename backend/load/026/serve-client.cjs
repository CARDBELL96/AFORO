const { createReadStream, statSync }=require('node:fs');
const { createServer, request }=require('node:http');
const { extname, resolve, sep }=require('node:path');
const prefixes=new Set(['web','studio','access']);
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg',
  '.woff':'font/woff','.woff2':'font/woff2'};
const client=process.env.AFORO_LAB_CLIENT;
if(!prefixes.has(client))throw new Error('Cliente de laboratorio desconocido.');
const root='/client';
createServer((req,res)=>{
  if(req.url?.startsWith('/api/v1/')){
    const proxy=request({host:'api-b',port:4310,path:req.url,method:req.method,headers:req.headers},reply=>{
      res.writeHead(reply.statusCode,reply.headers);reply.pipe(res);
    });
    proxy.once('error',()=>{res.writeHead(502).end();});req.pipe(proxy);return;
  }
  let path;
  try {path=resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));}
  catch {res.writeHead(400).end();return;}
  if(path!==root&&!path.startsWith(root+sep)){res.writeHead(404).end();return;}
  try {if(!statSync(path).isFile())path=resolve(root,'index.html');}
  catch {if(extname(path)){res.writeHead(404).end();return;}path=resolve(root,'index.html');}
  const asset=createReadStream(path);
  asset.once('error',()=>{res.writeHead(404).end();});
  asset.once('open',()=>{res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream'});asset.pipe(res);});
}).listen(8080,'0.0.0.0');
