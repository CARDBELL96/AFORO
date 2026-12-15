const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {randomUUID}=require('node:crypto');
const {mkdir,writeFile,mkdtemp,readFile}=require('node:fs/promises');
const {join,resolve}=require('node:path');
const {tmpdir}=require('node:os');
const {Pool}=require('../../backend/node_modules/pg');
const {createCore}=require('../../backend/dist/core');
const {migrate}=require('../../backend/dist/db/deploy');
const {httpServer}=require('../../backend/dist/http');
const {spec}=require('../../backend/dist/openapi');

const root=resolve(__dirname,'../..');
const output=process.env.AFORO_BROWSER_EVIDENCE?resolve(process.env.AFORO_BROWSER_EVIDENCE):join(__dirname,'evidence');
const name='AFORO · Encuentro de ensayo';
const domain='http://127.0.0.1';
const firstPort=Number(process.env.AFORO_BROWSER_START_PORT ?? 15173);
assert(Number.isSafeInteger(firstPort) && firstPort>=1024 && firstPort<=65532);
const ports={web:firstPort,studio:firstPort+2,access:firstPort+3};
let api;
const profileDb=new URL(process.env.DATABASE_URL || 'postgresql://127.0.0.1/blocked');
assert.ok(['127.0.0.1', 'localhost'].includes(profileDb.hostname));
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
const children=[];
async function waitFor(fn,description) {
  for (let i=0;i<120;i++) {
    try {const found=await fn();if(found)return found;} catch {}
    await new Promise(resolve=>setTimeout(resolve,250));
  }
  throw new Error('No se verificó '+description);
}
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
function vite(app,args=[],env={}) {
  const entry=join(root,app==='apps/studio'?'apps/studio':'apps/web','node_modules','vite','bin','vite.js');
  const child=spawn(process.execPath,[entry,...args],{cwd:join(root,app),windowsHide:true,stdio:'ignore',
    env:{...process.env,AFORO_DEV_API_TARGET:api,...env}});
  children.push(child);
}
async function fakeCamera(token){
  const qr=require('../../apps/web/node_modules/qrcode-generator')(0,'M');
  qr.addData(token);qr.make();
  const width=640,height=480,modules=qr.getModuleCount(),scale=Math.floor(400/(modules+8));
  const left=Math.floor((width-modules*scale)/2),top=Math.floor((height-modules*scale)/2);
  const y=Buffer.alloc(width*height,235),uv=Buffer.alloc(width*height/2,128);
  for(let row=0;row<modules;row++)for(let col=0;col<modules;col++)if(qr.isDark(row,col)){
    for(let scan=0;scan<scale;scan++){
      const offset=(top+row*scale+scan)*width+left+col*scale;
      y.fill(16,offset,offset+scale);
    }
  }
  const dir=await mkdtemp(join(tmpdir(),'aforo-fake-camera-'));
  const file=join(dir,'fixture.y4m');
  await writeFile(file,Buffer.concat([Buffer.from('YUV4MPEG2 W640 H480 F15:1 Ip A1:1 C420jpeg\nFRAME\n'),y,uv]));
  return file;
}
async function browser(camera){
  const profile=await mkdtemp(join(tmpdir(),'aforo-browser-'));
  const executable=process.env.AFORO_BROWSER_EXECUTABLE || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
  const chrome=spawn(executable,['--headless=new','--disable-gpu','--no-first-run','--remote-debugging-port=0',
    '--user-data-dir='+profile,...(camera?['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',
      '--use-file-for-fake-video-capture='+camera]:[])],{windowsHide:true,stdio:'ignore'});
  children.push(chrome);
  const port=await waitFor(async()=>Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split(/\r?\n/)[0]),'depuración de Chrome');
  const pages=await (await fetch(domain+':'+port+'/json/list')).json();
  const ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
  let id=0;
  const pending=new Map();
  const dialogs=[];
  ws.addEventListener('message',event=>{
    const data=JSON.parse(String(event.data));
    if(data.method==='Page.javascriptDialogOpening') dialogs.push(data.params);
    if(!pending.has(data.id))return;
    const {resolve,reject}=pending.get(data.id);
    pending.delete(data.id);
    if(data.error)reject(new Error(data.error.message));else resolve(data.result);
  });
  const send=(method,params={})=>new Promise((resolve,reject)=>{
    pending.set(++id,{resolve,reject});
    ws.send(JSON.stringify({id,method,params}));
  });
  const evaluate=async expression=>(await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})).result?.value;
  const visible=async text=>{
    try {
      return await waitFor(()=>evaluate('document.body?.textContent.toLowerCase().includes('+JSON.stringify(text.toLowerCase())+')'),text);
    } catch(error) {
      const location=await evaluate('document.location.href');
      const snippet=await evaluate('document.body?.innerText.slice(0,320)');
      throw new Error(error.message+' en '+location+' · '+snippet);
    }
  };
  const changeSession=async(cookie)=>{
    const [key,value]=cookie.split('=');
    assert((await send('Network.setCookie',{name:key,value,url:domain,path:'/api/v1',httpOnly:true})).success);
  };
  const screenshot=async label=>{
    if(process.env.AFORO_ACCESS_VISUAL==='1' && !label.startsWith('access-')) return;
    const {data}=await send('Page.captureScreenshot',{format:'png'});
    await writeFile(join(output,label+'.png'),Buffer.from(data,'base64'));
  };
  await send('Page.enable');
  return {send,evaluate,visible,changeSession,screenshot,dialogs,close:()=>ws.close()};
}
async function run(openBrowser=browser){
  let tab;
  try {
    await admin.query('CREATE SCHEMA '+schema);
    await migrate(pool);
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
    api=domain+':'+server.address().port;
    const organizer=await account('organizer'), buyer=await account('buyer'), operator=await account('operator');
    const {data:org}=await call('/studio/organizations',{name:'Organización de ensayo'},organizer.cookie);
    const scope={organizationId:org.id};
    const adminScenario=process.env.AFORO_ADMIN_E2E==='1';
    const adminUser=adminScenario?await account('admin-plus'):null;
    if(adminUser)await pool.query('INSERT INTO identity_global_administrators SELECT id FROM identity_users WHERE email=$1',[adminUser.email]);
    const invitation=adminScenario?(await call('/studio/team/invitations/create',{
      ...scope,email:operator.email,name:'Operador de ensayo',role:'GATE_OPERATOR',
    },organizer.cookie)).data:null;
    const captureAccess=process.env.AFORO_ACCESS_VISUAL==='1';
    const image=captureAccess ? (await call('/studio/media',{...scope,type:'image/webp',
      content:(await readFile(join(root,'apps','web','public','img','events','voces-del-rio.webp'))).toString('base64')},organizer.cookie)).data : null;
    const {data:venue}=await call('/studio/venues',{...scope,details:{location:{name:'Recinto de ensayo',city:'Ayacucho'}}},organizer.cookie);
    const {data:event}=await call('/studio/events',{...scope,details:{name,date:'2027-02-01',venueId:venue.id,
      place:'Recinto de ensayo',sectors:[{id:'general',name:'General',price:40,capacity:10}],
      status:'Borrador',capacity:10,sold:0,revenue:0,time:'20:00',theme:'indie',day:'01',month:'FEB',
      ...(image?{images:{cover:image.id}}:{})}},organizer.cookie);
    const {data:offer}=await call('/studio/publish',{...scope,id:event.id},organizer.cookie);
    const {data:hold}=await call('/reservations/hold',{eventId:offer.eventId,sectorId:'general',quantity:1},buyer.cookie);
    const method=process.env.AFORO_BROWSER_PAYMENT==='yape'?'yape':'card';
    const {data:paid}=await call('/payments/demo',{reservationId:hold.id,method},buyer.cookie);
    if(process.env.AFORO_BROWSER_EXHIBITION==='1'){
      const unauthorized=await fetch(api+'/api/v1/studio/admin/overview',{headers:{cookie:buyer.cookie}});
      assert.equal(unauthorized.status,403);
      const managed=await call('/studio/admin/accounts/create',{
        ...scope,email:'managed@example.test',name:'Operador de ensayo administrado',role:'GATE_OPERATOR',
      },adminUser.cookie);
      assert.equal(managed.data.mustChangePassword,true);
      assert.ok(managed.data.temporaryPassword && Date.parse(managed.data.temporaryPasswordExpiresAt)>Date.now());
      const session=await call('/identity/login',{email:'managed@example.test',password:managed.data.temporaryPassword});
      assert.equal(session.data.mustChangePassword,true);
    }
    vite('apps/web',['--host','127.0.0.1','--port',String(ports.web),'--strictPort'],{
      VITE_AFORO_CORE:'1',VITE_AFORO_IDENTITY:'1',VITE_AFORO_PUBLISHED_CATALOG:'1',
      VITE_AFORO_API_ORIGIN:'',VITE_AFORO_UNVERIFIED_BUYER_MODE:'0',
    });
    vite('apps/studio',['--host','127.0.0.1','--port',String(ports.studio),'--strictPort'],{VITE_AFORO_STUDIO_CORE:'1'});
    const accessRoot=process.env.AFORO_ACCESS_SNAPSHOT;
    vite('apps/access',[...(accessRoot?[resolve(accessRoot)]:[]),'--config','vite.config.mjs','--port',String(ports.access)]);
    await Promise.all(Object.values(ports).map(port=>waitFor(async()=> (await fetch(domain+':'+port)).ok,'Vite '+port)));
    await mkdir(output,{recursive:true});
    if(captureAccess) console.log('Access visual: servidores locales disponibles.');
    const virtualCamera=process.env.AFORO_BROWSER_FAKE_QR==='1';
    const continuity=process.env.AFORO_BROWSER_CONTINUITY==='1';
    assert(!(continuity&&virtualCamera),'Ejecuta la cámara virtual por separado del escenario de registro.');
    tab=await openBrowser(virtualCamera?await fakeCamera(paid.tickets[0].token):undefined,output);
    if(adminUser&&invitation){
      const studioOrigin=domain+':'+ports.studio;
      await tab.changeSession(adminUser.cookie);
      await tab.send('Page.navigate',{url:studioOrigin+'/'});
      await tab.visible('Resumen global');
      if(process.env.AFORO_ADMIN_CONTROLS==='1'){
        await tab.evaluate(`const form=document.querySelector('form.connected-settings');
          const target=form.elements.target;
          target.value=Array.from(target.options).find(option=>option.textContent.includes('buyer@example.test')).value;
          form.elements.name.value='Organización administrativa de ensayo';
          form.querySelector('input[type=checkbox]').checked=true;
          form.requestSubmit();`);
        await tab.visible('Operación registrada.');
        await tab.visible('Organización administrativa de ensayo');
        await tab.visible('createOrganization');
      }
      await tab.screenshot('studio-administrador-plus');
      await tab.changeSession(operator.cookie);
      await tab.send('Page.navigate',{url:studioOrigin+'/?onboarding=1#invitation='+encodeURIComponent(invitation.token)});
      await tab.visible('Aceptar invitación');
      await tab.evaluate("Array.from(document.querySelectorAll('button')).find(b=>/^Aceptar invitación(?: pendiente)?$/.test(b.textContent.trim())).click()");
      await tab.visible('Invitación aceptada.');
      await tab.screenshot('studio-invitacion-aceptada');
      if(process.env.AFORO_BROWSER_EXHIBITION==='1'){
        await tab.changeSession(adminUser.cookie);
        await tab.send('Page.navigate',{url:studioOrigin+'/'});
        await tab.visible('Resumen global');
        const selectAdminSection=label=>tab.evaluate(`(()=>{
          const sidebar=document.querySelector('.admin-sidebar');
          if(innerWidth<=1024 && !sidebar.closest('.admin-shell').classList.contains('is-drawer-open'))
            document.querySelector('[aria-label="Abrir navegación"]').click();
          const button=[...sidebar.querySelectorAll('button.admin-nav-item')].find(item=>
            item.querySelector('.admin-nav-label')?.textContent===${JSON.stringify(label)});
          if (!button) throw new Error('Sección administrativa ausente');
          button.click();
        })()`);
        const widths=[[1920,1080],[1440,900],[1366,768],[1024,768],[768,1024],[390,844],[360,800]];
        const sections=['Resumen global','Organizaciones','Cuentas Studio','Cuentas Access','Compradores','Invitaciones','Auditoría','Configuración'];
        if(method==='card'){
          for(const [width,height] of widths){
            await tab.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
            for(const section of sections){
              await selectAdminSection(section);
              await waitFor(()=>tab.evaluate(`Boolean([...document.querySelectorAll('.admin-nav-item[aria-current=page] .admin-nav-label')]
                .some(item=>item.textContent===${JSON.stringify(section)}))`),section);
              assert(await tab.evaluate('document.documentElement.scrollWidth<=innerWidth'),section+' '+width);
            }
            await selectAdminSection('Cuentas Access');
            await tab.visible('Cuentas Access');
            await tab.screenshot('studio-acciones-'+width);
          }
        }
        await tab.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:false});
        if(method==='card'){
          await selectAdminSection('Organizaciones');
          const organizationRow = '[aria-label="Directorio de organizaciones"] .admin-detail-link';
          await waitFor(()=>tab.evaluate(`Boolean(document.querySelector(${JSON.stringify(organizationRow)}))`),'directorio de organizaciones');
          await tab.evaluate(`document.querySelector(${JSON.stringify(organizationRow)}).click()`);
          await tab.visible('Organizaciones / Ficha');
          await tab.screenshot('studio-ficha-organizacion-390');
          await tab.evaluate("document.querySelector('dialog [aria-label=\"Cerrar detalle\"]').click()");
          await selectAdminSection('Auditoría');
          await waitFor(()=>tab.evaluate("Boolean(document.querySelector('.admin-table .admin-detail-link'))"),'registro de auditoría');
          await tab.evaluate("document.querySelector('.admin-table .admin-detail-link').click()");
          await tab.visible('Identificadores del registro');
          await tab.screenshot('studio-ficha-auditoria-390');
          await tab.evaluate("document.querySelector('dialog [aria-label=\"Cerrar detalle\"]').click()");
        }
        await selectAdminSection('Cuentas Access');
        await waitFor(()=>tab.evaluate("Boolean(document.querySelector('summary[aria-label=\"Acciones de operator\"]'))"),'fila del operador');
        await tab.evaluate("document.querySelector('summary[aria-label=\"Acciones de operator\"]').closest('tr').querySelector('.admin-detail-link').click()");
        await waitFor(()=>tab.evaluate("Boolean(document.querySelector('dialog.admin-detail[open]'))"),'ficha accesible de operador');
        await tab.visible('Correo electrónico');
        await tab.screenshot('studio-ficha-operador-390');
        await tab.evaluate("[...document.querySelectorAll('.admin-detail-tabs button')].find(button=>button.textContent==='Seguridad').click()");
        await tab.visible('Revocar sesiones');
        await tab.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
        await tab.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
        await waitFor(()=>tab.evaluate("!document.querySelector('dialog.admin-detail[open]')"),'cierre de ficha por teclado');
        await tab.evaluate("document.querySelector('summary[aria-label=\"Acciones de operator\"]').click()");
        await waitFor(()=>tab.evaluate("Boolean(document.querySelector('.admin-action-popover:popover-open'))"),'menú de acciones sobre la tabla');
        assert(await tab.evaluate("(()=>{const r=document.querySelector('.admin-action-popover:popover-open').getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight})()"));
        await tab.evaluate("Array.from(document.querySelectorAll('.admin-action-popover:popover-open button')).find(button=>button.textContent.includes('Asignaciones')).click()");
        await tab.visible('Asignaciones activas (0)');
        await tab.evaluate(`const event=document.getElementById('ad-asg-ev');event.value=${JSON.stringify(event.id)};
          event.dispatchEvent(new Event('change',{bubbles:true}));`);
        await waitFor(()=>tab.evaluate("Boolean(document.querySelector('#ad-asg-sec option[value=general]'))"),'sector del formulario administrativo');
        await tab.evaluate("const sector=document.getElementById('ad-asg-sec');sector.value='general';const form=sector.form;form.elements.gate.value='Puerta norte';form.requestSubmit();form.requestSubmit()");
        await tab.visible('Asignación creada. El operador ya puede verla en AFORO Access.');
        await tab.visible('Asignaciones activas (1)');
        assert(await tab.evaluate("document.getElementById('ad-asg-gate').value===''"));
        await tab.screenshot('studio-asignacion-confirmada');
        const current=await call('/gate/assignments',undefined,operator.cookie);
        assert.equal(current.data.filter(row=>row.gate==='Puerta norte'&&row.sectorId==='general').length,1);
      }
    }
    if(continuity){
      if(tab.clearSession) await tab.clearSession();
      else await tab.send('Network.clearBrowserCookies');
    }
    const continuityResult=continuity?await require('../008-identity-authentication/continuity/browser.cjs')({
      tab,waitFor,pool,eventId:offer.eventId,webOrigin:domain+':'+ports.web,eventName:name,messages,
    }):null;
    await tab.send('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
    await tab.changeSession(buyer.cookie);
    await tab.send('Page.navigate',{url:domain+':'+ports.web+'/eventos/'+offer.eventId});
    await tab.visible(name);
    await tab.screenshot('web-evento-publicado');
    const extended=process.env.AFORO_BROWSER_AUDIT==='1';
    const evidence={screens:{},checks:{}};
    const measure=async app=>{
      if(!extended)return;
      const rows=[];
      for(const [width,height] of [[1920,1080],[1440,900],[1366,768],[768,1024],[390,844]]){
        await tab.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width===390});
        const layout=await tab.evaluate(`new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve({
          title:document.title,viewport:innerWidth,content:document.documentElement.scrollWidth,
          landmarks:document.querySelectorAll('main').length,h1:document.querySelectorAll('h1').length
        }))))`);
        rows.push({width,height,...layout,horizontalOverflow:layout.content>layout.viewport});
      }
      evidence.screens[app]=rows;
    };
    await measure('web');
    if(extended) {
      evidence.navigation=await tab.evaluate(`new Promise(resolve=>{
        const result={layoutShiftSum:0,lcpMs:null};
        const observers=[];
        for(const type of ['largest-contentful-paint','layout-shift']) {
          if(!PerformanceObserver.supportedEntryTypes.includes(type))continue;
          const observer=new PerformanceObserver(list=>{
            for(const entry of list.getEntries()){
              if(type==='largest-contentful-paint')result.lcpMs=Math.round(entry.startTime);
              else if(!entry.hadRecentInput)result.layoutShiftSum+=entry.value;
            }
          });
          observer.observe({type,buffered:true});observers.push(observer);
        }
        setTimeout(()=>{observers.forEach(observer=>observer.disconnect());resolve(result);},400);
      })`);
      const webOrigin=domain+':'+ports.web;
      const legal={'aviso-legal':'Aviso legal',terminos:'Términos y condiciones',privacidad:'Política de privacidad',
        almacenamiento:'Cookies y almacenamiento','condiciones-de-compra':'Condiciones de compra',
        cancelaciones:'Cancelaciones y devoluciones',soporte:'Contacto y soporte'};
      for(const [id,title] of Object.entries(legal)){
        await tab.send('Page.navigate',{url:webOrigin+'/legal/'+id});
        await waitFor(()=>tab.evaluate('document.querySelector("main h1")?.textContent==='+JSON.stringify(title)),title);
      }
      evidence.checks.legalRoutes=Object.keys(legal).length;
      await tab.send('Input.dispatchKeyEvent',{type:'keyDown',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
      await tab.send('Input.dispatchKeyEvent',{type:'keyUp',key:'Tab',code:'Tab',windowsVirtualKeyCode:9});
      evidence.checks.skipLink=await tab.evaluate('document.activeElement?.getAttribute("href")==="#contenido"');
      await tab.send('Page.navigate',{url:webOrigin+'/cuenta/ingresar'});
      await tab.visible('Iniciar sesión');
      evidence.checks.accountRobots=await tab.evaluate("document.querySelector('meta[name=robots]').content");
      assert.match(evidence.checks.accountRobots,/noindex/);
    }
    await tab.changeSession(organizer.cookie);
    await tab.send('Emulation.setDeviceMetricsOverride',{width:1440,height:960,deviceScaleFactor:1,mobile:false});
    await tab.send('Page.navigate',{url:domain+':'+ports.studio+'/#eventos/'+event.id});
    await tab.visible('Organización de ensayo');
    const openOrganizerWorkspace="Array.from(document.querySelectorAll('button')).find(button=>button.textContent.trim()==='Abrir espacio de trabajo').click()";
    await tab.evaluate(openOrganizerWorkspace);
    await tab.visible(name);
    await tab.screenshot('studio-evento-publicado');
    if(process.env.AFORO_BROWSER_EXHIBITION==='1' && method==='card'){
      await tab.send('Emulation.setDeviceMetricsOverride',{width:768,height:1024,deviceScaleFactor:1,mobile:false});
      assert(await tab.evaluate('document.documentElement.scrollWidth<=innerWidth'),'Studio organizador a 768 px');
      await tab.screenshot('studio-organizador-tablet');
    }
    await measure('studio');
    await tab.send('Emulation.setDeviceMetricsOverride',{width:768,height:1024,deviceScaleFactor:1,mobile:true});
    await tab.send('Page.navigate',{url:domain+':'+ports.studio+'/'});
    await tab.visible('Organización de ensayo');
    const openOrganizerProfile="(document.querySelector('button[aria-label=\"Abrir mi perfil\"]') ?? Array.from(document.querySelectorAll('button')).find(button=>button.textContent.trim()==='Mi perfil')).click()";
    await tab.evaluate(openOrganizerProfile);
    await tab.visible('Guardar perfil');
    await tab.evaluate("const field=document.querySelector('input[name=name]'); field.value='Organizador de ensayo'; field.form.requestSubmit()");
    await tab.visible('Perfil actualizado.');
    await tab.send('Page.navigate',{url:domain+':'+ports.studio+'/'});
    await tab.visible('Organización de ensayo');
    await tab.evaluate(openOrganizerProfile);
    await waitFor(()=>tab.evaluate("document.querySelector('input[name=name]')?.value==='Organizador de ensayo'"),'perfil persistente');
    await tab.screenshot('studio-perfil-tablet');
    await tab.evaluate("Array.from(document.querySelectorAll('button')).find(button=>button.textContent.trim()==='Equipo').click()");
    await tab.visible('Asignar puesto');
    await tab.evaluate(`document.querySelector('input[name=email]').value=${JSON.stringify(operator.email)};
      document.querySelector('input[name=gate]').value='Puerta norte';
      const eventField=document.querySelector('select[name=eventId]');
      eventField.value=${JSON.stringify(event.id)};
      eventField.dispatchEvent(new Event('change',{bubbles:true}));`);
    await waitFor(()=>tab.evaluate("Boolean(document.querySelector('select[name=sectorId] option[value=general]'))"),'sector del evento');
    await tab.evaluate("const sector=document.querySelector('select[name=sectorId]');sector.value='general';sector.form.requestSubmit()");
    await tab.visible('Puesto asignado.');
    await tab.screenshot('studio-equipo-operador-asignado');
    if(process.env.AFORO_STUDIO_OPERATIONS_VISUAL==='1'){
      const sizes=[[1440,900],[768,1024],[390,844]];
      const capture=async name=>{
        for(const [width,height] of sizes){
          await tab.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
          await tab.evaluate('window.scrollTo(0,0)');
          await tab.screenshot(`studio-${name}-${width}`);
        }
      };
      await capture('equipo');
      await tab.evaluate("Array.from(document.querySelectorAll('button')).find(b=>b.textContent.trim()==='Volver a organizaciones').click()");
      await tab.visible('Organización de ensayo');
      await tab.evaluate(openOrganizerWorkspace);
      for(const [route,heading] of [['entradas','Emitidas'],['audiencia','Compradores únicos'],['accesos','Puertas asignadas'],['configuracion','Guardar configuración']]){
        await tab.evaluate(`location.hash='operaciones/${route}'`);
        await tab.visible(heading);
        if(route==='entradas'){
          await waitFor(()=>tab.evaluate("Array.from(document.querySelectorAll('.connected-metrics > div')).some(card=>card.querySelector('span').textContent==='Emitidas' && card.querySelector('strong').textContent==='1')"),'boleto emitido en Studio');
          await tab.evaluate(`window.studioExport='';const originalCreate=URL.createObjectURL;
            URL.createObjectURL=function(blob){void blob.text().then(value=>window.studioExport=value);return originalCreate.call(this,blob);};
            Array.from(document.querySelectorAll('button')).find(b=>b.textContent==='Exportar página CSV').click();
            URL.createObjectURL=originalCreate;`);
          await waitFor(()=>tab.evaluate("window.studioExport.includes('Boleto') && window.studioExport.split('\\r\\n').length===2"),'CSV de boletos');
        }
        if(route==='configuracion'){
          await tab.evaluate("const contact=document.querySelector('input[name=contactEmail]');contact.value='contact@example.test';contact.form.requestSubmit()");
          await tab.visible('Configuración guardada.');
        }
        await capture(route);
      }
    }
    await tab.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    await tab.changeSession(operator.cookie);
    await tab.send('Page.navigate',{url:domain+':'+ports.access+'/'});
    await tab.visible('Puerta norte');
    const accessViewports=[[1920,1080],[1440,900],[1366,768],[1024,768],[768,1024],[390,844],[360,800]];
    if(process.env.AFORO_BROWSER_EXHIBITION==='1' && method==='card'){
      for(const [width,height] of accessViewports){
        await tab.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false});
        assert(await tab.evaluate('document.documentElement.scrollWidth<=innerWidth'),'Access '+width);
        await tab.screenshot('access-puesto-activo-'+width);
      }
      await tab.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    }
    if(captureAccess) {
      if(!accessRoot)await waitFor(()=>tab.evaluate("!document.querySelector('#event-photo').hidden && document.querySelector('#event-photo').naturalWidth>0"),'portada publicada');
      for(const [width,height] of accessViewports) {
        await tab.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
        for(const [tabName,panel] of [['scan','scan-panel'],['history','history-panel'],['profile','profile-panel']]) {
          await tab.evaluate(`document.querySelector('[data-tab="${tabName}"]').click(); window.scrollTo(0,0)`);
          await waitFor(()=>tab.evaluate(`!document.getElementById('${panel}').hidden`),panel);
          if(tabName==='profile')await waitFor(()=>tab.evaluate("!document.querySelector('#profile-edit').hidden"),'perfil cargado');
          if(!accessRoot)assert(await tab.evaluate('document.documentElement.scrollWidth <= innerWidth'),`Access ${tabName} ${width}`);
          await tab.screenshot(`access-${tabName}-${width}`);
        }
      }
      await tab.evaluate("document.querySelector('[data-tab=scan]').click()");
      await tab.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    }
    const token=JSON.stringify(continuityResult?.ticketToken??paid.tickets[0].token);
    const submit="document.querySelector('[name=token]').value="+token+";document.getElementById('scan').requestSubmit()";
    if(process.env.AFORO_BROWSER_EXHIBITION==='1'){
      await tab.evaluate("document.querySelector('[name=token]').value='https://example.test/qr-ajeno';document.getElementById('scan').requestSubmit()");
      await waitFor(()=>tab.evaluate("document.querySelector('#message')?.dataset.kind==='error'"),'rechazo de QR ajeno');
      await tab.screenshot('access-qr-ajeno');
    }
    if(virtualCamera)await tab.evaluate('document.querySelector("#camera").click()');
    else await tab.evaluate(submit);
    await tab.visible('Entrada canjeada correctamente.');
    await tab.screenshot('access-ingreso-confirmado');
    await tab.evaluate(submit);
    await tab.visible('Esta entrada ya fue canjeada.');
    assert(await tab.evaluate('document.documentElement.scrollWidth <= window.innerWidth'));
    assert(await tab.evaluate('document.querySelector("#message").getBoundingClientRect().bottom <= window.innerHeight'));
    await tab.screenshot('access-entrada-usada');
    await measure('access');
    await tab.evaluate('document.querySelector("#account-menu summary").click();document.querySelector("#account-profile").click()');
    await waitFor(()=>tab.evaluate("!document.querySelector('#profile-edit').hidden && document.querySelector('#profile-detail').textContent.includes('operator@example.test')"),'perfil de Access cargado');
    await tab.evaluate('document.querySelector("#profile-panel").scrollIntoView()');
    await tab.screenshot('access-perfil-movil');
    await tab.evaluate('document.querySelector("#account-menu summary").click();document.querySelector("#account-exit").click()');
    await tab.visible('Sesión cerrada.');
    assert(await tab.evaluate("fetch('/api/v1/identity/profile',{credentials:'include'}).then(response=>response.status===401)"));
    if(captureAccess) {
      for(const [width,height] of accessViewports) {
        await tab.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
        await tab.evaluate('window.scrollTo(0,0)');
        if(!accessRoot)assert(await tab.evaluate('document.documentElement.scrollWidth <= innerWidth'),`Access login ${width}`);
        await tab.screenshot(`access-login-${width}`);
        await tab.evaluate('document.querySelector("#recovery-open").click()');
        await tab.screenshot(`access-recovery-${width}`);
        await tab.evaluate('document.querySelector("#recovery-close").click()');
      }
    }
    const status=await call('/studio/workspace',scope,organizer.cookie);
    assert.equal(status.data.events[0].admitted,1);
    await writeFile(join(output,'browser.json'),JSON.stringify({studio:true,web:true,accessManual:true,
      ...(virtualCamera?{virtualCamera:true,physicalCamera:false}:{}),duplicateRejected:true,
      admitted:1,profilePersisted:true,sessionRevoked:true,viewports:[1440,768,390],...(continuityResult?{continuity:continuityResult.checks}:{}),...(extended?evidence:{})},null,2)+'\n');
    console.log('Navegador: catálogo, Studio, ingreso manual y rechazo de segundo ingreso verificados.');
  } finally{
    await tab?.close();
    for(const child of children)child.kill();
    if(server.listening) await new Promise(resolve=>server.close(resolve));
    await pool.end();
    if(process.env.AFORO_BROWSER_EXHIBITION==='1') await admin.query('DROP SCHEMA IF EXISTS '+schema+' CASCADE');
    await admin.end();
  }
}
module.exports=run;
if(require.main===module) run().catch(error=>{console.error(error.message);process.exitCode=1;});
