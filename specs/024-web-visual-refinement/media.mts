import { chromium } from 'playwright';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { EVENT_PHOTOGRAPHY } from '../../frontend/src/data/photography';

const url='http://127.0.0.1:5173';
const folder='frontend/public/img/national-024';
const phase='specs/024-web-visual-refinement';
const archive=[
  ['arctic','ArcticMonkeys_2006_01-original.jpg','Opodeldok','by/2.0','Arctic Monkeys','artist','54% 27%'],
  ['strokes','TheStrokes.jpg','Matt','by-sa/2.0','The Strokes','artist','54% 48%'],
  ['mirlos','Los_Mirlos_Yaam_June_2017_1.jpg','Montecruz Foto','by-sa/2.0','Los Mirlos','artist','52% 42%'],
  ['radiohead','Radiohead_Stage.jpg','Wonker Wonker','by/2.0','Radiohead','artist','49% 48%'],
  ['metal','Lacuna_Coil_live_in_Lima,_Peru_2017.jpg','WackeNacken','by-sa/4.0','metal-punk','environment','55% 45%'],
  ['huayno','EL_HUAYNO.JPG','Georgedelaselva','by-sa/4.0','folclore','environment','50% 48%'],
  ['jazz','Chris_Potter_in_Vienna,_2019_1.jpg','Bjørn Erik Pedersen','by-sa/4.0','jazz-acustica','environment','52% 45%'],
  ['salsa','Fiesta_por_la_paz_y_diálogo_intercultural_a_ritmo_de_salsa_(01).jpg','Diario de Madrid','by/4.0','fiestas','environment','52% 47%'],
  ['grupo5','Christian_Yaipén_en_Cuando_pienses_en_volver.jpg','Visit Peru','by/3.0','Grupo 5','artist','52% 42%'],
] as const;
const lab=[
  ['jazz-malecon','jazz-acustica'], ['huamanga-carnaval','cultura'], ['costa-riot','metal-punk'],
  ['selva-electrica','electronica'], ['altiplano-sub','electronica'], ['cumbia-cosmica','cumbia-chicha'],
  ['barrio-cromado','urbana'], ['ritual-sillar','folclore'], ['eco-huanchaco','rock-indie'],
  ['viento-wititi','festivales'],
] as const;
type Event = {id:string; slug:string; title:string; artist:string; category:string; originalSlug?:string; demo:boolean; images:{cover:string}};
const response=await fetch(url+'/api/v1/catalog/published');
assert.equal(response.status,200);
const events=await response.json() as Event[];
assert.equal(events.length,200);
assert.ok(events.every(event=>event.demo&&/^[a-z0-9-]+$/.test(event.id)));
await mkdir(folder,{recursive:true});
const browser=await chromium.launch();
const manifest:Record<string, unknown>={};
const rows:unknown[]=[];
const credits:string[]=[];
const selections=new Map<string,{bytes:Buffer; kind:'artist'|'environment'|'illustration'; author:string; source:string; license:string; licenseUrl:string; position:string; description:string}>();
for(const [key,file,author,license,match,kind,position] of archive) {
  const bytes=await readFile('test-results/024-sources/'+key+'.jpg').catch(()=>undefined);
  if(!bytes) continue;
  const event=events.find(entry=>!entry.originalSlug&&!selections.has(entry.id) && (kind==='artist'?entry.artist===match:entry.category===match));
  if(!event) continue;
  selections.set(event.id,{bytes,kind,author,source:'https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(file),
    license:'CC '+license.replace('/',' ').toUpperCase(),licenseUrl:'https://creativecommons.org/licenses/'+license+'/',position,
    description:key==='grupo5'?'Christian Yaipén · Fotograma de archivo':key==='metal'?'Lacuna Coil en Lima · Archivo de ambientación':kind==='environment'?'Foto de ambientación · '+match:match+' · Archivo de una presentación anterior'});
}
for(const [asset,category] of lab) {
  const event=events.find(entry=>!entry.originalSlug&&!selections.has(entry.id)&&entry.category===category&&entry.artist.includes(' · '));
  if(!event) continue;
  selections.set(event.id,{bytes:await readFile('frontend/public/media/claude/'+asset+'.jpg'),kind:'illustration',
    author:'AFORO Experience Lab',source:'/creditos.html',license:'Uso académico AFORO',licenseUrl:'/creditos.html',position:'50% 50%',description:'Ilustración de ambientación'});
}
try {
  const page=await browser.newPage();
  for(const event of events) {
    const original=event.originalSlug&&EVENT_PHOTOGRAPHY[event.originalSlug];
    const selected=selections.get(event.id);
    const fallback='/api/v1/catalog/media?id='+encodeURIComponent(event.images.cover);
    if(original) {
      const media=await readFile('frontend/public'+original.src);
      rows.push({id:event.id,title:event.title,artist:event.artist,category:event.category,kind:original.kind,
        author:original.credit.author,source:original.credit.source,license:original.credit.license,credit:original.credit.details,
        position:original.position,cover:original.src,variants:original.srcSet,bytes:media.length,sha256:createHash('sha256').update(media).digest('hex')});
      continue;
    }
    const fetched = selected ? undefined : await fetch(url+fallback);
    if(fetched) assert.equal(fetched.status,200,event.id);
    const bytes=selected?.bytes??Buffer.from(await fetched!.arrayBuffer());
    const encodings=await page.evaluate(async raw=>{
      const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(raw),byte=>byte.charCodeAt(0))]));
      const widths=[...new Set([Math.min(480,bitmap.width),Math.min(1440,bitmap.width)])];
      return widths.map(width=>{
        const canvas=document.createElement('canvas');
        canvas.width=width;canvas.height=Math.round(bitmap.height*width/bitmap.width);
        canvas.getContext('2d')!.drawImage(bitmap,0,0,width,canvas.height);
        return {width,height:canvas.height,data:canvas.toDataURL('image/webp',.87).split(',')[1]!};
      });
    },bytes.toString('base64'));
    const variants=[];
    for(const {width,height,data} of encodings) {
      const name=event.id+'-'+width+'.webp';
      const output=Buffer.from(data,'base64');
      assert.equal(output.subarray(8,12).toString(),'WEBP');
      await writeFile(folder+'/'+name,output);
      variants.push({width,height,src:'/img/national-024/'+name,bytes:output.length,sha256:createHash('sha256').update(output).digest('hex')});
    }
    const credit={author:selected?.author??'AFORO',source:selected?.source??'/creditos.html#catalogo-nacional',
      license:selected?.license??'Uso académico AFORO',licenseUrl:selected?.licenseUrl??'/creditos.html#catalogo-nacional',
      details:'/img/national-024/creditos.html#'+event.id,changes:'Redimensionado y conversión a WebP. Recorte visual adaptable en la interfaz.'};
    const kind=selected?.kind??'illustration';
    const src=variants.at(-1)!.src;
    const srcSet=variants.map(item=>item.src+' '+item.width+'w').join(', ');
    const position=selected?.position??'50% 50%';
    const alt=selected?.description??'Ilustración geométrica original del evento DEMO';
    manifest[event.id]=selected ? {src,srcSet,position,kind,alt,...(kind!=='illustration'?{credit}:{})} : true;
    rows.push({id:event.id,title:event.title,artist:event.artist,category:event.category,kind,...credit,position,variants,
      quality:selected?'Fuente editorial local; variantes verificadas':'Ilustración de Core; fuente de 640 px, priorizar reemplazo documental'});
    if(selected) credits.push(`<li id="${event.id}">${escape(alt)} · ${escape(credit.author)} · <a href="${credit.source}">Fuente</a> · <a href="${credit.licenseUrl}">${credit.license}</a>. ${credit.changes}</li>`);
  }
} finally { await browser.close(); }
await writeFile('frontend/src/data/national-media.json',JSON.stringify(manifest,null,2)+'\n');
await writeFile(folder+'/creditos.html','<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Créditos de archivo · AFORO</title><main><h1>Créditos del catálogo académico</h1><p>Material de archivo y ambientación para simulaciones sin afiliación ni venta oficial.</p><ul>'+credits.join('\n')+'</ul><p>Las restantes ilustraciones son composiciones originales de <a href="/creditos.html#catalogo-nacional">AFORO</a>.</p></main></html>');
await writeFile(phase+'/evidencias/matriz-fotografica.json',JSON.stringify(rows,null,2)+'\n');
console.log(`Matriz: ${rows.length} publicaciones. ${[...selections.values()].filter(s=>s.kind!=='illustration').length} nuevas variantes documentales o ambientales, ${selections.size} nuevas selecciones editoriales.`);
function escape(value:string) {return value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');}
