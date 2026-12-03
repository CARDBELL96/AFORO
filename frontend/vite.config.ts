import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { EVENTS } from './src/data/events';
import { DEMO_REFERENCE_DATE, selectFeaturedEvent } from './src/lib/hero';

const escapeHtml=(value:string)=>value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
function httpsOrigin(value:string|undefined) {
  if (!value) return undefined;
  const origin=new URL(value);
  if(origin.protocol!=='https:' || origin.origin!==value) throw new Error('Usa un origen HTTPS exacto para VITE_AFORO_SITE_ORIGIN.');
  return origin.origin;
}

export default defineConfig(({ mode }) => {
  const { AFORO_DEV_API_TARGET } = loadEnv(mode, process.cwd(), 'AFORO_DEV_');
  const web=loadEnv(mode,process.cwd(),'VITE_AFORO_');
  const site=httpsOrigin(web.VITE_AFORO_SITE_ORIGIN);
  const api=httpsOrigin(web.VITE_AFORO_API_ORIGIN);
  const indexable=Boolean(site && web.VITE_AFORO_INDEXABLE==='1');
  const target = AFORO_DEV_API_TARGET || 'http://127.0.0.1:4310';
  const origin = new URL(target);
  if (origin.origin !== target || origin.protocol !== 'http:' || !['127.0.0.1', 'localhost'].includes(origin.hostname))
    throw new Error('AFORO_DEV_API_TARGET debe ser un origen HTTP local sin barra final.');
  return {
    plugins: [react(), {
      name:'aforo-public-metadata',
      apply:'build',
      async writeBundle({dir}) {
        const out=resolve(dir??'dist');
        const template=await readFile(resolve(out,'index.html'),'utf8');
        if(api) {
          const headers=await readFile(resolve(out,'_headers'),'utf8');
          await writeFile(resolve(out,'_headers'),headers.replace("img-src 'self' data: blob:","img-src 'self' data: blob: "+api)
            .replace("connect-src 'self'","connect-src 'self' "+api));
        }
        async function write(path:string,title:string,description:string,index=false,canonical=true,image?:string,srcset?:string) {
          const headers=[
            site && canonical ? `<link rel="canonical" href="${escapeHtml(site+path)}"><meta property="og:url" content="${escapeHtml(site+path)}">` : '',
            site && image?.startsWith('/') && !image.startsWith('//') ? `<meta property="og:image" content="${escapeHtml(site+image)}"><meta name="twitter:image" content="${escapeHtml(site+image)}">` : '',
            srcset && image && web.VITE_AFORO_PUBLISHED_CATALOG!=='1' ?
              `<link rel="preload" as="image" href="${escapeHtml(image)}" imagesrcset="${escapeHtml(srcset)}" imagesizes="(max-width: 760px) 100vw, 70vw" fetchpriority="high">` : '',
          ].join('');
          const html=template.replace(/<title>[^<]*<\/title>/,`<title>${escapeHtml(title)}</title>`)
            .replace(/(<meta (?:name|property)="(?:description|og:description|twitter:description)" content=")[^"]*/g,(_match,prefix)=>prefix+escapeHtml(description))
            .replace(/(<meta (?:name|property)="(?:og:title|twitter:title)" content=")[^"]*/g,(_match,prefix)=>prefix+escapeHtml(title))
            .replace('noindex, follow',index?'index, follow':'noindex, follow')
            .replace('</head>',headers+'</head>');
          const target=path==='/404.html'?resolve(out,'404.html'):resolve(out,'.'+path,'index.html');
          await mkdir(resolve(target,'..'),{recursive:true});
          await writeFile(target,html);
        }
        const description='Catálogo y compra simulada de AFORO, proyecto académico de Arquitectura de Software.';
        const hero=selectFeaturedEvent(EVENTS,new Date(DEMO_REFERENCE_DATE))?.image.photography;
        await Promise.all([
          write('/','AFORO — El pulso de lo que vivimos',description,indexable,true,
            hero?.hero??hero?.src,hero?.heroSrcSet??hero?.srcSet),
          write('/eventos','Cartelera y exploración · AFORO',description,indexable),
          write('/404.html','Página no encontrada · AFORO',description,false,false),
          ...EVENTS.map(event=>write('/eventos/'+event.slug,event.title+' · AFORO',
            `Ficha académica de ${event.title}. Sin venta oficial.`,false,true,event.image.photography?.src??event.image.photo,event.image.photography?.srcSet)),
          ...['ingresar','registro','verificar','recuperar','restablecer','perfil'].map(screen=>
            write('/cuenta/'+screen,'Cuenta · AFORO',description,false,false)),
          write('/checkout','Compra simulada · AFORO',description,false,false),
          writeFile(resolve(out,'robots.txt'),indexable?
            'User-agent: *\nAllow: /\nSitemap: '+site+'/sitemap.xml\n':
            'User-agent: *\nDisallow: /\n'),
          writeFile(resolve(out,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+
            (indexable?['/','/eventos'].map(path=>'<url><loc>'+escapeHtml(site+path)+'</loc></url>').join(''):'')+'</urlset>\n'),
        ]);
      },
    }],
    server: { port: 5173, proxy: { '/api/v1': target } },
  };
});
