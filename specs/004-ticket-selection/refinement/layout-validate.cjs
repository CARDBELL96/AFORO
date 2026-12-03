const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { chromium } = require('C:/Program Files/WindowsApps/OpenAI.CodexPrimaryRuntime.v26-1119-907-0_26.1119.907.0_x64__3k8sg7r9htsxt/dependencies/node/node_modules/playwright');
(async () => {
 const browser = await chromium.launch({headless:true, executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 const report = {routes:[], errors:[], templates:[]};
 try {
  const page = await browser.newPage();
  page.on('pageerror', error => report.errors.push(error.message));
  await page.goto('http://127.0.0.1:4180');
  const events = await page.evaluate(async () => (await import('/src/data/events.ts')).EVENTS);
  assert.equal(events.length,20);
  for (const width of [1440,768,390,360]) {
   await page.setViewportSize({width,height:width===1440?1000:844});
   const captured = new Set();
   for (const event of events) {
    await page.goto('http://127.0.0.1:4180/eventos/'+event.slug);
    await page.locator('.venue-map').waitFor();
    const metrics = await page.evaluate(() => {
     const canvas = document.querySelector('.venue-canvas');
     const map = document.querySelector('.venue-map');
     return {width:innerWidth,document:document.documentElement.scrollWidth,canvasWidth:canvas.clientWidth,canvasScrollWidth:canvas.scrollWidth,canvasHeight:canvas.clientHeight,canvasScrollHeight:canvas.scrollHeight,template:map.dataset.template,blocks:map.querySelectorAll('.venue-block-label').length};
    });
    assert.equal(metrics.width,metrics.document,'document overflow '+event.slug);
    assert.ok(metrics.canvasScrollWidth<=metrics.canvasWidth+1,'map horizontal overflow');
    assert.ok(metrics.canvasScrollHeight<=metrics.canvasHeight+1,'map vertical overflow');
    assert.ok(metrics.blocks>=15);
    const selected = page.locator('.venue-zone[aria-pressed=true]');
    const before = await selected.getAttribute('aria-label');
    for (const sold of await page.locator('.venue-zone.sold').all()) {
     await sold.dispatchEvent('click');
     assert.equal(await selected.getAttribute('aria-label'),before);
    }
    if (!captured.has(metrics.template) && [1440,390].includes(width)) {
     await page.locator('.venue-map').screenshot({path:path.join(__dirname,metrics.template+(width===390?'-mobile':'')+'.png')});
     await page.locator('#entradas').scrollIntoViewIfNeeded();
     if(width===1440 && metrics.template==='arena') await page.screenshot({path:path.join(__dirname,'desktop-composition.png')});
     if(width===390 && metrics.template==='arena') await page.screenshot({path:path.join(__dirname,'mobile-composition.png')});
     captured.add(metrics.template);
    }
    if(width===1440) {
     await page.locator('#entradas').scrollIntoViewIfNeeded();
     await page.evaluate(()=>scrollBy(0,160));
     const sticky=await page.evaluate(()=>({nav:document.querySelector('.chrome').getBoundingClientRect().bottom,panel:document.querySelector('.detail__aside').getBoundingClientRect().top}));
     assert.ok(sticky.panel>=sticky.nav,JSON.stringify(sticky));
     metrics.sticky=sticky;
    } else {
     await page.locator('.mobilebar button').click();
     const panel=await page.locator('.ticket-panel').evaluate(el=>({width:el.clientWidth,scroll:el.scrollWidth,primary:el.querySelector('.stub__actions button').getBoundingClientRect().bottom,total:el.querySelector('.stub__total').getBoundingClientRect().bottom}));
     assert.ok(panel.scroll<=panel.width,'panel overflow '+width+' '+event.slug+' '+JSON.stringify(panel));
     assert.ok(panel.primary<=844 && panel.total<=844,'primary action offscreen');
     assert.equal(await page.locator('.ticket-panel').count(),1);
     metrics.panel=panel;
     await page.keyboard.press('Escape');
     assert.equal(await page.locator('.ticket-panel.is-open').count(),0);
    }
    report.routes.push({slug:event.slug,...metrics});
   }
  }
  assert.deepEqual(report.errors,[]);
  report.templates=[...new Set(report.routes.map(x=>x.template))];
  fs.writeFileSync(path.join(__dirname,'layout-validation.json'),JSON.stringify(report,null,2));
  console.log('80 rutas/anchos validados; tres plantillas; sin overflow al 100%; sticky, total, CTA y Escape correctos.');
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exit(1)});

