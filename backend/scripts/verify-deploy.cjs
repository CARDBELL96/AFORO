const assert=require('node:assert/strict');
const {randomBytes,randomUUID}=require('node:crypto');
const {spawn,spawnSync}=require('node:child_process');
const {Pool}=require('pg');

async function main() {
  const source=new URL(process.env.DATABASE_URL);
  if (source.hostname!=='127.0.0.1' || !source.pathname.endsWith('_test'))
    throw new Error('El laboratorio exige PostgreSQL loopback con una base *_test.');
  const schema='deploy_'+randomUUID().replaceAll('-','');
  const admin=new Pool({connectionString:source.href});
  const operatorKey=randomBytes(32).toString('hex');
  const runtime=process.env.AFORO_RUNTIME_DIR||process.cwd();
  const port=Number(process.env.AFORO_VERIFY_PORT||4321);
  source.searchParams.set('options','-c search_path='+schema);
  const env={...process.env,DATABASE_URL:source.href,NODE_ENV:'production',PORT:String(port),
    AFORO_JWT_SECRET:randomBytes(32).toString('hex'),AFORO_OPERATOR_KEY:operatorKey,
    AFORO_CORS_ORIGINS:'https://web.example.test',AFORO_PUBLIC_ORIGIN:'https://api.example.test',AFORO_DEMO_AUTH:'1',
    REDIS_CATALOG_NAMESPACE:schema};
  delete env.AFORO_HOST;
  const api='http://127.0.0.1:'+port;
  const read=async(path,options)=>{
    const response=await fetch(api+path,options);
    assert.equal(response.status,200,path);
    return response.json();
  };
  function command(args,vars=env,cwd=runtime) {
    const result=spawnSync(process.execPath,args,{env:vars,cwd,encoding:'utf8',windowsHide:true});
    assert.equal(result.status,0,result.stderr);
    return result.stdout.trim();
  }
  async function start(vars) {
    const child=spawn(process.execPath,['dist/server.js'],{env:vars,cwd:runtime,stdio:['ignore','pipe','inherit'],windowsHide:true});
    try {
      for(let attempt=0;attempt<40;attempt++){
        if(child.exitCode!==null) throw new Error('API finalizó antes de readiness.');
        try {const response=await fetch(api+'/health');if(response.ok)return child;}catch {}
        await new Promise(resolve=>setTimeout(resolve,250));
      }
      throw new Error('API no lista.');
    } catch(error) {child.kill();throw error;}
  }
  async function stop(child) {
    if(child.exitCode!==null)return;
    await new Promise(resolve=>{child.once('exit',resolve);child.kill();});
  }
  try {
    await admin.query('CREATE SCHEMA '+schema);
    const installed=command(['dist/db/deploy.js','deploy'],{...env,AFORO_SEED_DEMO:'1'});
    const reapplied=command(['dist/db/deploy.js','deploy'],{...env,AFORO_SEED_DEMO:'1'});
    assert.match(installed,/registradas/);
    assert.match(reapplied,/ya aplicadas/);
    const child=await start(env);
    let online;
    try {
      const page=await fetch(api+'/docs');
      assert.equal(page.status,200);
      assert.match(await page.text(),/SwaggerUIBundle/);
      assert.equal((await read('/openapi.json')).openapi,'3.0.3');
      const cors=await fetch(api+'/api/v1/reservations/hold',{method:'OPTIONS',headers:{Origin:'https://web.example.test'}});
      assert.equal(cors.status,204);
      assert.equal(cors.headers.get('access-control-allow-origin'),'https://web.example.test');
      assert.equal((await read('/api/v1/catalog/events')).length,20);
      for(let i=0;i<6;i++) {
        await read('/api/v1/catalog/events');
        online=await read('/metrics/cache');
        if(online.hits) break;
        await new Promise(resolve=>setTimeout(resolve,250));
      }
      if(env.REDIS_URL) {
        assert.ok(online.hits>0,'Redis configurado debe servir aciertos');
        command(['dist/db/deploy.js','deploy'],{...env,AFORO_SEED_DEMO:'1'});
        await read('/api/v1/catalog/events');
        assert.ok((await read('/metrics/cache')).sourceLoads>online.sourceLoads,'El seed invalida el catálogo caliente');
      }
    } finally {await stop(child);}
    const unavailable=await start({...env,REDIS_URL:'redis://127.0.0.1:1'});
    let fallback,flow;
    try {
      assert.equal((await read('/api/v1/catalog/events')).length,20);
      fallback=await read('/metrics/cache');
      assert.ok(fallback.readFailures>0);
      flow=JSON.parse(command(['scripts/smoke.cjs'],{...env,AFORO_API_ORIGIN:api,AFORO_SMOKE_OUTPUT:''},process.cwd()));
      assert.equal(flow.admission,true);
      assert.equal(flow.repeatedAdmission,false);
    } finally {await stop(unavailable);}
    console.log(JSON.stringify({schema,installed,reapplied,online,fallback,flow},null,2));
  } finally {await admin.end();}
}
void main().catch(error=>{console.error(error.message);process.exitCode=1;});
