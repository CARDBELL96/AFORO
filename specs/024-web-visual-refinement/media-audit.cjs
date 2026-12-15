const assert=require('node:assert/strict');
const {readFile,writeFile,readdir,unlink}=require('node:fs/promises');
const {join,resolve}=require('node:path');
const {chromium}=require('playwright');
const root='http://127.0.0.1:5173';
const out=join(__dirname,'evidencias');

(async()=>{
  const matrix=JSON.parse(await readFile(join(out,'matriz-fotografica.json'),'utf8'));
  const assets=resolve('frontend/public/img/national-024');
  const used=new Set(matrix.flatMap(row=>Array.isArray(row.variants)?row.variants.map(variant=>variant.src.split('/').at(-1)):[]));
  for(const file of await readdir(assets)) {
    if (/^(demo-023-nac-\d+)-\d+\.webp$/.test(file)&&!used.has(file)) await unlink(join(assets,file));
  }
  const browser=await chromium.launch();
  const summary={publicationCount:matrix.length,types:{},assets:used.size,decoded:0};
  try{
    const page=await browser.newPage({viewport:{width:1480,height:900}});
    await page.goto(root+'/creditos.html');
    for(let group=0; group<4; group++){
      const rows=matrix.slice(group*50,group*50+50);
      const stats=await page.evaluate(async entries=>{
        document.head.replaceChildren();
        document.body.replaceChildren();
        document.body.style.cssText='background:#101114;color:#f4f0e8;font:14px system-ui;margin:18px';
        const heading=document.createElement('h1');heading.textContent='AFORO · Revisión de portadas DEMO';document.body.append(heading);
        const board=document.createElement('div');
        board.style.cssText='display:grid;grid-template-columns:repeat(10,minmax(0,1fr));gap:10px';
        document.body.append(board);
        return Promise.all(entries.map(async row=>{
          const tile=document.createElement('figure');
          tile.style.cssText='margin:0;min-width:0';
          const img=document.createElement('img');
          img.src=Array.isArray(row.variants)?row.variants[0].src:row.cover;
          img.style.cssText='width:100%;aspect-ratio:4/3;display:block;border-radius:5px;object-fit:cover;object-position:'+row.position;
          const caption=document.createElement('figcaption');
          caption.style.cssText='font-size:10px;overflow-wrap:anywhere';
          caption.textContent=row.id+' · '+row.kind;
          tile.append(img,caption);board.append(tile);
          await img.decode();
          return img.naturalWidth;
        }));
      },rows);
      assert.equal(stats.length,50);
      assert.ok(stats.every(width=>width>=330));
      summary.decoded+=stats.length;
      await page.screenshot({path:join(out,`plancha-${group+1}.png`),fullPage:true});
    }
    for(const row of matrix) summary.types[row.kind]=(summary.types[row.kind]??0)+1;
    await writeFile(join(out,'audit-medios.json'),JSON.stringify(summary,null,2)+'\n');
    console.log(summary);
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
