const {chromium}=require('@playwright/test');
const {writeFileSync}=require('node:fs');
(async()=>{
 const browser=await chromium.launch();
 const results=[];
 try{
 for(let i=0;i<5;i++){
 const context=await browser.newContext({viewport:{width:1440,height:900}});
 const p=await context.newPage();
 await p.addInitScript(()=>{
   window.paint=[];
   new PerformanceObserver(l=>l.getEntries().forEach(e=>window.paint.push([e.startTime,e.element?.nodeName]))).observe({type:'largest-contentful-paint',buffered:true});
 });
 const response=await p.goto('https://studio.aforo.tech',{waitUntil:'networkidle'});
 const entry=await p.evaluate(()=>{
 const entries=performance.getEntriesByType('resource');
 const navigation=performance.getEntriesByType('navigation')[0];
 return {paint:window.paint,lcp:window.paint.at(-1)?.[0],ttfb:Math.round(navigation.responseStart),bytes:entries.reduce((t,e)=>t+e.transferSize,0),resources:entries.map(e=>[new URL(e.name).pathname,Math.round(e.startTime),Math.round(e.responseStart),Math.round(e.responseEnd),e.transferSize])};
 });
 entry.cache=response.headers()['x-vercel-cache']; results.push(entry);
 console.log(entry.lcp,entry.ttfb,entry.bytes,entry.cache);
 await context.close();
 }
 writeFileSync(__dirname+'/evidencias/publicado/entrada.json',JSON.stringify(results,null,2));
 }finally{await browser.close()}
})()
