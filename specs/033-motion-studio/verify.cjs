const assert=require('node:assert/strict');
const fs=require('node:fs');
const summary={};
for(const stage of ['antes','despues','release','repeat','touch']){
 const r=require('./evidencias/'+stage+'/report.json');
 const views=Object.values(r.pages);
 const metrics=summary[stage]={
   samples:views.length,entryCLS:r.pages['org-entry'].cls,entryLCP:r.pages['org-entry'].lcp,
   adminLCP:r.pages['admin-entry']?.lcp,maxCLS:Math.max(...views.map(v=>v.cls)),
   overflow:Math.max(...views.map(v=>v.overflow)),media:r.api['org/api/v1/studio/media/read'],
   status:r.api['org/api/v1/studio/ai/status'],interval:r.statusTimes?.slice(1).map((t,i)=>t-r.statusTimes[i])
 };
 assert.equal(r.isolation,403);
 assert.deepEqual(r.errors,[]);
 assert.equal(metrics.overflow,0);
 assert.ok(metrics.maxCLS<=.1&&metrics.entryLCP<=2500);
 assert.equal(metrics.media,3);
 if(stage==='touch'){
   assert.equal(r.manual,'true');assert.deepEqual(r.waapiReduced,[]);continue;
 }
 assert.ok(r.recovery);
 if(stage==='antes'||stage==='despues')assert.equal(metrics.status,1);
 if(stage==='despues')for(const name of ['shared','wave','floatPrint','waapi:beta-panel','waapi:detail-poster','gain','dial'])assert.ok(r.orgAnimations.includes(name),name);
 if(stage==='repeat'||stage==='release'){
   assert.equal(views.length,124);
   assert.ok(metrics.adminLCP<=2500&&r.focus&&r.waveChanged);
   assert.equal(r.reduced,0);assert.equal(r.motion,'0s');
   assert.equal(r.offscreen.state,'paused');
   assert.ok(r.adminAnimations.includes('adminReveal'));
   assert.ok(!r.adminAnimations.includes('wave'));
   if(stage==='repeat')assert.ok(metrics.interval.every(ms=>ms>=30000));
 }
}
if(process.argv.includes('--public')){
 const r=require('./evidencias/publicado/public.json');
 assert.ok(r.waveChanged&&r.focus&&r.posterSpread!=='none');
 assert.deepEqual(r.errors,[]);
 assert.ok(Object.keys(r.hashes).length>0&&Object.values(r.hashes).every(h=>h.match));
 assert.ok(r.rank.length&&r.rank.every(([type,width])=>type==='IMG'&&width>0));
 summary.public={hashes:Object.keys(r.hashes).length,lcp:r.entry.lcp,bytes:r.bytes,withDocument:r.entry.total};
}
fs.writeFileSync(__dirname+'/evidencias/mediciones.json',JSON.stringify(summary,null,2));
console.table(summary);
