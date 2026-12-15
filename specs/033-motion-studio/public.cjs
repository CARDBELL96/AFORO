const {chromium}=require('@playwright/test'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const origin='https://studio.aforo.tech', stage=process.argv[2]||'antes', dir=path.join(__dirname,'evidencias',stage);
fs.mkdirSync(dir,{recursive:true});
(async()=>{
 const browser=await chromium.launch();
 try{
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 const p=await context.newPage(),report={scripts:{},errors:[],views:{},status:[]};
 await p.addInitScript(()=>{
 window.lcp=0;window.shifts=[];
 new PerformanceObserver(list=>{window.lcp=list.getEntries().at(-1).startTime}).observe({type:'largest-contentful-paint',buffered:true});
 new PerformanceObserver(list=>list.getEntries().forEach(e=>{if(!e.hadRecentInput)window.shifts.push({t:e.startTime,value:e.value,nodes:e.sources.map(s=>s.node?.nodeName)})})).observe({type:'layout-shift',buffered:true});
 });
 p.on('console',msg=>{if(msg.type()==='error'&&!/401|403/.test(msg.text()))report.errors.push('console error')});

 p.on('pageerror',err=>report.errors.push(err.name));
 p.on('response',async r=>{
 const url=new URL(r.url());if(r.status()>=400)report.status.push([url.pathname,r.status()]);
 if(url.pathname.endsWith('/studio/workspace')&&r.ok()){
 const {events}=await r.json();
 report.events=events.length;
 report.media=events.map(e=>[e.publishedEventId,Object.keys(e.details.images||{}),Object.keys(e.details).filter(k=>/slug|photo|poster/.test(k))]);
 }
 if(url.pathname.endsWith('/ai/status')&&r.ok()) report.ai=(await r.json()).mode;
 if(/\.(css|js)$/.test(url.pathname)&&url.origin===origin)report.scripts[url.pathname]=crypto.createHash('sha256').update(await r.body()).digest('hex');
 });
 await p.goto(origin,{waitUntil:'networkidle'});
 report.bytes=await p.evaluate(()=>performance.getEntriesByType('resource').reduce((s,e)=>s+e.transferSize,0));
 report.entry=await p.evaluate(()=>({lcp:window.lcp,shifts:window.shifts,total:performance.getEntriesByType('navigation')[0].transferSize+performance.getEntriesByType('resource').reduce((s,e)=>s+e.transferSize,0)}));
 if(new URL(p.url()).origin!==origin)throw Error('Origen inesperado');
 await p.locator('input[type=email]').fill(process.env.AFORO_ORGANIZER_EMAIL);
 await p.locator('input[type=password]').fill(process.env.AFORO_ORGANIZER_PASSWORD);
 await p.locator('form button[type=submit], form button:not([type])').last().click();
 await p.getByRole('button',{name:/Abrir espacio de trabajo/i}).first().click();
 await p.locator('aside.sidebar').waitFor();
 for(const [key,hash,selector] of [['events','eventos','.s2-events-toolbar, .s2-list-poster, .photo-poster, .event-card'],['create','crear','.creation-chooser'],['sales','operaciones/ventas','.sales-analytics']]){
 await p.evaluate(h=>{window.shifts=[];location.hash=h},hash);
 await p.locator(selector).first().waitFor({timeout:10000});
 if(key==='events')await p.waitForFunction(()=>document.querySelectorAll('.event-card img.is-loaded').length>=3,null,{timeout:20000});
 if(key==='create')await p.waitForFunction(()=>!document.body.innerText.includes('Comprobando disponibilidad'));
 await p.waitForLoadState('networkidle');await p.waitForTimeout(350);
 report.views[key]=await p.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,shifts:window.shifts,icons:[...document.querySelectorAll('svg.lucide')].filter(el=>el.getBoundingClientRect().width>0).length}));
 await p.screenshot({path:path.join(dir,key+'.jpg'),mask:[p.locator('.sidebar footer,.account-menu,.account-trigger,header .avatar')]});
 }
 await p.locator('.sales-rank-grid').scrollIntoViewIfNeeded();
 if(stage==='despues'||stage==='publicado')await p.waitForFunction(()=>[...document.querySelectorAll('.s2-rank-thumb')].every(el=>el.querySelector('img.is-loaded')?.naturalWidth>0),null,{timeout:20000});
 await p.locator('.sales-rank-grid').screenshot({path:path.join(dir,'ranking.jpg')});
 report.rank=await p.locator('.s2-rank-thumb>*').evaluateAll(els=>els.map(el=>[el.tagName,el.naturalWidth]));
 if(stage==='despues'||stage==='publicado'){
 const dist=path.join(__dirname,'../../studio/dist/assets');
 report.hashes={};
 for(const file of fs.readdirSync(dist).filter(f=>/\.(js|css)$/.test(f))){
 const local=crypto.createHash('sha256').update(fs.readFileSync(path.join(dist,file))).digest('hex');
 const response=await context.request.get(origin+'/assets/'+file);
 const remote=crypto.createHash('sha256').update(await response.body()).digest('hex');
 report.hashes[file]={local,remote,match:local===remote};
 }
 console.log(report.entry);console.log('hashes',Object.keys(report.hashes).length,'different',Object.keys(report.hashes).filter(k=>!report.hashes[k].match));
 }
 await p.evaluate(()=>{location.hash='crear'});
 await p.locator('.creation-choice-ai').waitFor();
 const wave=p.locator('.band-1');
 await wave.scrollIntoViewIfNeeded();
 const before=await wave.evaluate(el=>getComputedStyle(el).transform);
 await p.waitForTimeout(260);
 report.waveChanged=before!==await wave.evaluate(el=>getComputedStyle(el).transform);
 const manual=p.locator('.creation-choice:not(.creation-choice-ai)');
 await manual.focus();
 await p.waitForTimeout(340);
 report.posterSpread=await p.locator('.edition.left').evaluate(el=>getComputedStyle(el).transform);
 await p.screenshot({path:path.join(dir,'manual.jpg'),mask:[p.locator('.sidebar footer,.account-menu,.account-trigger,header .avatar')]});
 await p.keyboard.press('Enter');
 await p.locator('.creation-mode').waitFor();
 report.focus=await p.evaluate(()=>document.activeElement.matches('.creation-mode button[aria-pressed=true]'));
 fs.writeFileSync(path.join(dir,'public.json'),JSON.stringify(report,null,2));
 console.log(report.waveChanged,report.posterSpread,report.focus);console.log(report.events,report.media?.slice(0,2),report.ai,report.rank,report.bytes);
 }finally{await browser.close()}
})().catch(e=>{console.error(e.name,e.message.split('\n')[0].slice(0,120));process.exitCode=1});
