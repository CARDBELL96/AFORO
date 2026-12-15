const assert=require('node:assert/strict');

const {randomUUID}=require('node:crypto');
const {mkdir,writeFile,readFile}=require('node:fs/promises');
const {join,resolve}=require('node:path');

const {Pool}=require('../../backend/node_modules/pg');
const {createCore}=require('../../backend/dist/core');
const {migrate}=require('../../backend/dist/db/deploy');
const {httpServer}=require('../../backend/dist/http');
const {spec}=require('../../backend/dist/openapi');

const root=resolve(__dirname,'../..');


const domain='http://127.0.0.1';
const firstPort=Number(process.env.AFORO_BROWSER_START_PORT ?? 15173);
assert(Number.isSafeInteger(firstPort) && firstPort>=1024 && firstPort<=65532);
const ports={web:firstPort,studio:firstPort+2,access:firstPort+3};
let api;
const profileDb=new URL(process.env.DATABASE_URL || 'postgresql://127.0.0.1/blocked');
assert.equal(profileDb.hostname,'127.0.0.1');
assert.match(profileDb.pathname,/_test$/);
assert.ok(['postgres:', 'postgresql:'].includes(profileDb.protocol) && !profileDb.search && !profileDb.hash);
const admin=new Pool({connectionString:profileDb.href});
const schema='browser_'+randomUUID().replaceAll('-','');
const pool=new Pool({connectionString:profileDb.href,options:'-c search_path='+schema});
const messages=new Map();
const core=createCore(pool,randomUUID()+randomUUID(),undefined,undefined,{
  secret:randomUUID()+randomUUID(),
  mail:{async send(email,purpose,value){if(purpose==='verify')messages.set(email,value);}},
});
const server=httpServer(core,spec,{origins:new Set(Object.values(ports).map(port=>domain+':'+port))});
async function call(path,data,cookie) {
  const response=await fetch(api+'/api/v1'+path,{method:data===undefined?'GET':'POST',
    headers:{...(data===undefined?{}:{'Content-Type':'application/json'}),
      ...(cookie?{cookie}:{}),'Idempotency-Key':randomUUID()},
    body:data===undefined?undefined:JSON.stringify(data)});
  const result=await response.json();
  assert(response.ok,path+' '+response.status+' '+result.error?.code);
  return {data:result,cookie:response.headers.get('set-cookie')?.split(';')[0]};
}
async function account(name) {
  const email=name+'@example.test';
  const password=randomUUID();
  await call('/identity/register',{name,email,password});
  const {cookie}=await call('/identity/login',{email,password});
  await call('/identity/verify-email',{email,code:messages.get(email)},cookie);
  return {cookie,email};
}
const {chromium}=require('@playwright/test');
const stage=process.argv[2]||'local';
const filming=['antes','despues'].includes(stage);
const dir=join(__dirname,'evidencias',stage);
const dist=join(root,stage==='antes'?'test-results/studio033-before':'studio/dist');
const report={pages:{},errors:[],api:{},build:stage};
const widths=filming?[1440]:[1440,360,390,768,1024,1920];
async function run(){
 await mkdir(dir,{recursive:true});
 await admin.query('CREATE SCHEMA '+schema);
 let browser;
 try{
 await migrate(pool);
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 api=domain+':'+server.address().port;
 const organizer=await account('carlos'),buyer=await account('buyer'),globalUser=await account('admin-plus'),owner=await account('owner');
 await pool.query('INSERT INTO identity_global_administrators SELECT id FROM identity_users WHERE email=$1',[globalUser.email]);
 const {data:org}=await call('/studio/organizations',{name:'Estudio académico'},organizer.cookie);
 const {data:second}=await call('/studio/organizations',{name:'Catálogo académico nacional'},owner.cookie);
 const scope={organizationId:org.id};
 const denied=await fetch(api+'/api/v1/studio/workspace',{method:'POST',headers:{cookie:organizer.cookie,'Content-Type':'application/json'},body:JSON.stringify({organizationId:second.id})});
 report.isolation=denied.status;assert.equal(denied.status,403);
 const {data:venue}=await call('/studio/venues',{...scope,details:{location:{name:'Teatro',city:'Ayacucho'}}},organizer.cookie);
 const photos=['voces-del-rio','altiplano-sound','marea-baja'];
 for (const [i,title] of ['Voces del río','Festival del valle','Sesión acústica'].entries()){
 const image=(await call('/studio/media',{...scope,type:'image/webp',content:(await readFile(join(root,'frontend','public','img','events',photos[i]+'.webp'))).toString('base64')},organizer.cookie)).data;
 const {data:event}=await call('/studio/events',{...scope,details:{name:title,date:'2027-05-01',venueId:venue.id,description:'Festival de música andina en Ayacucho',terms:'Ingreso desde las 18 horas',place:'Teatro',sectors:[{id:'general',name:'General',price:80-i*15,capacity:100,color:'#59bfd4'}],status:'Borrador',capacity:100,sold:0,revenue:0,time:'20:00',theme:'indie',day:'01',month:'MAY',images:{cover:image.id}}},organizer.cookie);
 const {data:offer}=await call('/studio/publish',{...scope,id:event.id},organizer.cookie);
 const {data:hold}=await call('/reservations/hold',{eventId:offer.eventId,sectorId:'general',quantity:3-i},buyer.cookie);
 await call('/payments/demo',{reservationId:hold.id,method:i===1?'yape':'card'},buyer.cookie);
 }
 browser=await chromium.launch();
 for(const [role,user] of [['org',organizer],['admin',globalUser]]){
 const context=await browser.newContext({hasTouch:stage==='touch',viewport:{width:1440,height:900},...(filming&&role==='org'?{recordVideo:{dir:join(root,'test-results'),size:{width:1152,height:720}}}:{})});
 const host=domain+':'+ports.studio;
 const [cookieName,...rest]=user.cookie.split('=');
 await context.addCookies([{name:cookieName,value:rest.join('='),url:host}]);
 let failOnce=false;const p=await context.newPage();p.setDefaultTimeout(8000);
 p.on('pageerror',e=>report.errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error'&&!m.text().includes('403')&&!m.text().includes('503'))report.errors.push(m.text())});
 await p.route('**/*',async r=>{
 const u=new URL(r.request().url());
 if(u.origin!==host)return r.abort();
 if(u.pathname.startsWith('/api/')){
 if (failOnce && u.pathname.endsWith('/operations')){failOnce=false;return r.fulfill({status:503,json:{error:{message:'Interrupción controlada en laboratorio'}}})}
 if(u.pathname.endsWith('/ai/status'))(report.statusTimes??=[]).push(Date.now());
 const k=role+u.pathname;report.api[k]=(report.api[k]||0)+1;
 if(u.pathname.endsWith('media/read'))await new Promise(t=>setTimeout(t,420));
 const response=await r.fetch({url:api+u.pathname+u.search});return r.fulfill({response});
 }
 await r.fulfill({path:join(dist,u.pathname==='/'?'index.html':u.pathname)});
 });
 await p.addInitScript(()=>{
 window.shifts=[];window.lcp=0;
 window.seen=new Set();
 document.addEventListener('animationstart',e=>window.seen.add(e.animationName));
 const animate=Element.prototype.animate;
 Element.prototype.animate=function(...args){
 window.seen.add('waapi:'+this.className);return animate.apply(this,args)
 };
 if(document.startViewTransition){
 const transition=document.startViewTransition.bind(document);
 document.startViewTransition=(fn)=>{const t=transition(fn);t.ready.then(()=>window.seen.add('shared'),()=>window.seen.add('skipped'));return t};
 }
 new PerformanceObserver(l=>l.getEntries().forEach(e=>{if(!e.hadRecentInput)window.shifts.push({t:e.startTime,v:e.value,nodes:e.sources.map(s=>s.node?.className||s.node?.nodeName)})})).observe({type:'layout-shift',buffered:true});
 new PerformanceObserver(l=>window.lcp=l.getEntries().at(-1).startTime).observe({type:'largest-contentful-paint',buffered:true});
 });
 async function shot(key,all=true){
 await p.waitForTimeout(filming?540:350);
 const result=await p.evaluate(()=>{
 let max=0,start=-Infinity,last=-Infinity,sum=0;
 for(const {t,v} of window.shifts){if(t-start>=5000||t-last>=1000){start=t;sum=0}last=t;sum+=v;max=Math.max(max,sum)}
 const out={cls:max,shifts:window.shifts,lcp:window.lcp,overflow:document.documentElement.scrollWidth-innerWidth,icons:[...document.querySelectorAll('svg.lucide')].filter(el=>el.getBoundingClientRect().width>0).length};
 window.shifts=[];return out;
 });
 if(!key.endsWith('-entry'))delete result.lcp;report.pages[key]=result;
 if(result.overflow||result.cls>.1)console.log(key,result.overflow,result.cls);
 if(all)await p.screenshot({path:join(dir,key+'.jpg'),quality:78});
 }
 async function reset(){await p.evaluate(()=>{window.shifts=[];scrollTo(0,0)})}
 await p.goto(host,{waitUntil:'networkidle'});
 await shot(role+'-entry');
 if(role==='org'){
 await p.getByRole('button',{name:/Abrir espacio de trabajo/i}).first().click();
 await p.locator('aside.sidebar').waitFor();await shot('dashboard');
 async function route(hash,selector){await reset();await p.evaluate(h=>location.hash=h,hash);await p.locator(selector).first().waitFor()}
 if(stage==='touch'){
 await p.setViewportSize({width:390,height:844});
 await p.addScriptTag({content:'Object.defineProperty(document,"startViewTransition",{value:undefined})'});
 await route("crear",".creation-chooser");
 await p.locator(".creation-choice:not(.creation-choice-ai)").tap();
 await p.locator(".creation-mode").waitFor();
 await shot("manual-touch");
 report.manual=await p.locator('.creation-mode button').first().getAttribute('aria-pressed');
 await p.locator(".creation-mode button").nth(1).tap();
 await p.locator(".creation-mode button").first().tap();
 await p.emulateMedia({reducedMotion:'reduce'});
 await route("eventos",".s2-events-filters");
 await p.locator('.poster-button').first().tap();
 await p.locator('.detail-tabs').waitFor();await shot('touch-detail');
 report.waapiReduced=await p.evaluate(()=>Array.from(window.seen).filter(key=>key.startsWith("waapi:detail")));
 await p.unrouteAll({behavior:'wait'});await context.close();break;
 }
 for(const [hash,selector,key] of [['eventos','.s2-events-filters','events'],['operaciones/ventas','.sales-analytics','sales'],['crear','.creation-chooser','create']]){
 await route(hash,selector);
 for(const width of widths){
 if(width!==1440){await p.setViewportSize({width,height:900});await reset()}
 await shot(key+width);
 if(filming && key==='events'){
 await p.locator('.poster-button img.is-loaded').first().waitFor();
 await p.locator('.poster-button').first().click();
 await p.locator('.detail-tabs').waitFor();await shot('detail');
 await p.locator('.detail-tabs button').nth(2).click();await shot('tab');
 await p.goBack();await p.locator('.s2-events-filters').waitFor();await shot('return');
 }
 if(key==='sales'&&width===1440){
 await p.locator('.sales-rank-grid').scrollIntoViewIfNeeded();await p.waitForTimeout(450);
 report.ranking=await p.locator('.s2-rank-thumb img').evaluateAll(els=>els.map(el=>el.naturalWidth));
 await p.locator('.sales-rank-grid').screenshot({path:join(dir,'ranking.jpg')});
 await p.locator('.s2-kpi-btn').first().click();await p.locator('.s2-kpi-drawer').waitFor();await shot('kpi');
 await p.locator('.s2-kpi-btn').first().click();
 const query=p.getByLabel('Buscar transacciones');await query.fill('sin resultados xyz');await p.locator('.sales-transactions .sales-empty').waitFor();await query.fill('');
 if(stage!=='baseline'){assert.ok(report.ranking.length===3&&report.ranking.every(Boolean));await p.locator('.sales-transactions td button').first().click();await p.locator('.order-reference').waitFor();await shot('orders');await p.locator('.period-picker select').selectOption('week')}
 await reset();
 }
 }
 await p.setViewportSize({width:1440,height:900});
 }
 if(['repeat','release'].includes(stage)){
 const wave=p.locator('.band-1');
 await wave.scrollIntoViewIfNeeded();
 const sample=()=>wave.evaluate(el=>getComputedStyle(el).transform);
 const initial=await sample();await p.waitForTimeout(180);report.waveChanged=initial!==await sample();
 await p.emulateMedia({reducedMotion:'reduce'});
 report.reduced=await wave.evaluate(el=>el.getAnimations().length);
 await p.emulateMedia({reducedMotion:'no-preference'});
 await p.setViewportSize({width:360,height:530});
 await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
 await p.waitForTimeout(250);
 report.offscreen=await wave.evaluate(el=>({position:el.getBoundingClientRect().bottom,state:getComputedStyle(el).animationPlayState}));
 await p.setViewportSize({width:1440,height:900});await reset();
 }
 if(filming){
 for(const selector of ['.creation-choice-ai','.creation-choice:not(.creation-choice-ai)']){
 const target=p.locator(selector);await target.scrollIntoViewIfNeeded();const b=await target.boundingBox();
 await p.mouse.move(b.x+20,b.y+50);await p.mouse.move(b.x+b.width-30,b.y+180,{steps:35});await p.waitForTimeout(550);
 }
 }
 await p.locator('.creation-choice-ai').focus();await p.keyboard.press('Enter');await p.locator('.creation-mode').waitFor();await shot('assistant');report.focus=await p.evaluate(()=>document.activeElement.matches('.creation-mode button'));
 await p.locator('.creation-mode button').first().click();
 await p.locator('.beta-fields input').first().fill('Encuentro de Ayacucho');
 await p.locator('.beta-fields textarea').first().fill('Música en vivo en los Andes');
 await p.waitForTimeout(800);
 await route('eventos','.s2-events-filters');await route('crear','.s2-stepper');
 assert.equal(await p.locator('.beta-fields input').first().inputValue(),'Encuentro de Ayacucho');
 report.recovery=true;
 // Completar el borrador local de prueba sin modificar publicaciones.
 await p.evaluate(id=>{
 const key=Object.keys(localStorage).find(k=>k.startsWith('aforo-builder-'+id)&&k.endsWith('-new')),draft=JSON.parse(localStorage.getItem(key));
 Object.assign(draft.event,{date:'2027-05-11',time:'20:00',place:'Teatro',location:{source:'manual',name:'Teatro',city:'Ayacucho',address:'Centro',country:'Perú'},terms:'Mayores de edad'});
 localStorage.setItem(key,JSON.stringify(draft));
 },org.id);
 await route('eventos','.s2-events-filters');await route('crear','.s2-stepper');
 for(let i=0;i<8;i++){
 await p.locator('.s2-stepper button').nth(i).click();
 await p.locator('.s2-stepper button').nth(i).and(p.locator('[aria-current=step]')).waitFor();
 if(filming && i===3){
 await p.locator('.venue-canvas').scrollIntoViewIfNeeded();await p.getByLabel('Acercar plano').click();await shot('zoom');await p.getByLabel('Ajustar a la vista').click();await p.waitForTimeout(500);
 }
 for(const width of widths){await p.setViewportSize({width,height:900});if(filming)await p.locator('.builder-footer').scrollIntoViewIfNeeded();else await reset();await shot('step'+(i+1)+'-'+width,width===1440||width===360)}
 await p.setViewportSize({width:1440,height:900});
 }
 await p.evaluate(async()=>{for(const hash of ['eventos','operaciones/ventas','crear','eventos']){location.hash=hash;await new Promise(requestAnimationFrame)}});
 await p.locator('.s2-events-filters').waitFor();
 if(['repeat','release'].includes(stage)){
 failOnce=true;await route('operaciones/accesos','.connected-ops [role=alert]');await shot('controlled-error');
 await p.getByRole('button',{name:'Actualizar',exact:true}).click();
 await p.locator('.connected-ops [role=alert]').waitFor({state:'detached'});
 await p.locator('.connected-metrics').waitFor();await shot('retry');
 }
 await p.emulateMedia({reducedMotion:'reduce'});await route('eventos','.s2-events-filters');
 report.motion=await p.evaluate(()=>getComputedStyle(document.querySelector('.studio-view-stage')).animationDuration);
 }else{
 for(const label of ['Cuentas Studio','Organizaciones','Eventos globales','Cuentas Access','Compradores','Invitaciones','Auditoría','Configuración']){
 await reset();
 await p.locator('.admin-nav-item').filter({hasText:label}).first().click();
 for(const width of widths){if(width!==1440){await p.setViewportSize({width,height:900});await reset()}await shot(label+width,width===1440||width===360)}
 await p.setViewportSize({width:1440,height:900});
 if(label==='Cuentas Studio'){
 if(['repeat','release'].includes(stage)){
 await p.locator('.directory-sort').first().click();
 await p.locator('.admin-filter-bar input,.admin-panel input').first().fill('carlos');
 }
 await p.locator('.admin-user-name').filter({hasText:/Carlos/i}).click();
 await p.locator('.admin-detail-tabs button').nth(1).click();await shot('membership');
 if(stage!=='baseline'){
 await p.getByText('Invitar a otra organización').focus();await p.keyboard.press('Enter');
 await p.locator('#ad-inv-org').selectOption(second.id);
 assert.equal(await p.locator('#ad-inv-role').inputValue(),'ORGANIZER');
 await shot('invite');await p.getByRole('button',{name:'Cancelar'}).last().click();await p.locator('.admin-user-name').filter({hasText:/Carlos/i}).click();await p.keyboard.press('Escape');await p.locator('dialog[open]').waitFor({state:'detached'});
 }else await p.keyboard.press('Escape');
 }
 }
 }
 report[role+'Animations']=await p.evaluate(()=>Array.from(window.seen));
 await p.unrouteAll({behavior:'wait'});await context.close();if(p.video())await p.video().saveAs(join(dir,'studio.webm'));if(filming)break;
 }
 }finally{
 await browser?.close();server.close();
 await writeFile(join(dir,'report.json'),JSON.stringify(report,null,2));console.log(Object.keys(report.pages).length,report.errors.slice(0,3));
 await pool.end();await admin.query('DROP SCHEMA '+schema+' CASCADE');await admin.end();
 }
}
run().catch(e=>{console.error(e.message.slice(0,700));process.exitCode=1})
