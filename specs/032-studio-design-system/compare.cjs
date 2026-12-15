const fs=require('node:fs'),path=require('node:path');
const results={};
for(const stage of ['baseline','validated','release']){
 const r=require('./evidencias/'+stage+'/report.json');
 const views=Object.entries(r.pages);
 const summary=results[stage]={
   samples:views.length,
   entry:Object.fromEntries(views.filter(([k])=>k.endsWith('-entry')).map(([k,v])=>[k,{lcp:v.lcp,cls:v.cls}])),
   maxCls:Math.max(...views.map(([,v])=>v.cls)),maxOverflow:Math.max(...views.map(([,v])=>v.overflow)),
   errors:r.errors,media:r.api['org/api/v1/studio/media/read'],ai:r.api['org/api/v1/studio/ai/status'],
   ranking:r.ranking,recovery:r.recovery,motion:r.motion,isolation:r.isolation
 };
 if(stage!=='baseline'&&(summary.samples!==124||summary.maxCls>.1||summary.maxOverflow||summary.errors.length||Object.values(summary.entry).some(e=>!e.lcp||e.lcp>2500)||summary.isolation!==403||!summary.recovery||summary.motion!=='0s'||summary.ranking.length!==3||summary.media!==3||summary.ai!==1))process.exitCode=1;
}
fs.writeFileSync(path.join(__dirname,'evidencias','comparativa.json'),JSON.stringify(results,null,2));
console.log(results.release);
