const { chromium } = require('playwright');
const { writeFile } = require('node:fs/promises');
(async () => {
  const browser = await chromium.launch();
  try {
    const samples=[];
    for(let i=0;i<5;i++){
      const context=await browser.newContext({viewport:{width:1440,height:900}});
      const page=await context.newPage();
      await page.goto('http://127.0.0.1:5173/eventos');
      await page.locator('main .poster, main .aforo-event-card').first().waitFor();
      await page.evaluate(() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
      samples.push(await page.evaluate(()=>{
        const nav=performance.getEntriesByType('navigation')[0];
        return {domContentLoaded:Math.round(nav.domContentLoadedEventEnd), firstPaint:Math.round(performance.getEntriesByName('first-contentful-paint')[0]?.startTime??0),
          observed:Math.round(performance.now()), resources:performance.getEntriesByType('resource').length};
      }));
      await context.close();
    }
    await writeFile(process.argv[2],JSON.stringify(samples,null,2));
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
