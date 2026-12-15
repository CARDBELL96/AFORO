const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
const output='specs/026-performance-and-concurrency/evidence';
(async()=>{
 const browser=await chromium.launch();
 try{
   const page=await browser.newPage({viewport:{width:1680,height:1150}});
   if(process.argv.includes('--report')){
     await page.goto(pathToFileURL(resolve(output,'report.html')).href);
     await page.getByRole('heading',{name:'Rendimiento AFORO · Fase 026'}).waitFor();
     await page.screenshot({path:output+'/report-preview.png',fullPage:true});
     return;
   }
   await page.goto('http://127.0.0.1:57630/d/aforo-perf-026/aforo-rendimiento-026',{waitUntil:'domcontentloaded'});
   await page.getByText('Lecturas p95',{exact:true}).waitFor({timeout:30000});
   await page.getByText('c-5000-paced-memory',{exact:true}).first().waitFor({timeout:30000});
   await page.evaluate(() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await page.screenshot({path:output+'/grafana.png'});
   await page.getByText('CPU pico del generador',{exact:true}).evaluate(element=>element.scrollIntoView({block:'start'}));
   await page.getByText('RAM pico del generador',{exact:true}).waitFor();
   await page.evaluate(() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await page.screenshot({path:output+'/grafana-recursos.png'});
 }finally{await browser.close();}
})().catch(error=>{console.error(error.message);process.exitCode=1;});
