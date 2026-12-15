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
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/react/') || id.includes('node_modules/react-dom/')) return 'react-vendor';
          },
        },
      },
    },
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
        async function write(path:string,title:string,description:string,index=false,canonical=true,image?:string,srcset?:string,imageAlt?:string) {
          const resolvedOgImage = site
            ? (image?.startsWith('/') && !image.startsWith('//') ? site+image : site+'/og-web.jpg')
            : undefined;
          const headers=[
            site && canonical ? `<link rel="canonical" href="${escapeHtml(site+path)}"><meta property="og:url" content="${escapeHtml(site+path)}">` : '',
            srcset && image && web.VITE_AFORO_PUBLISHED_CATALOG!=='1' ?
              `<link rel="preload" as="image" href="${escapeHtml(image)}" imagesrcset="${escapeHtml(srcset)}" imagesizes="(max-width: 760px) 100vw, 70vw" fetchpriority="high">` : '',
          ].join('');
          let html=template.replace(/<title>[^<]*<\/title>/,`<title>${escapeHtml(title)}</title>`)
            .replace(/(<meta (?:name|property)="(?:description|og:description|twitter:description)" content=")[^"]*/g,(_match,prefix)=>prefix+escapeHtml(description))
            .replace(/(<meta (?:name|property)="(?:og:title|twitter:title)" content=")[^"]*/g,(_match,prefix)=>prefix+escapeHtml(title))
            .replace('noindex, follow',index?'index, follow':'noindex, follow');
          if (resolvedOgImage) {
            html=html.replace(/(<meta (?:name|property)="(?:og:image|twitter:image)" content=")[^"]*/g,(_match,prefix)=>prefix+escapeHtml(resolvedOgImage));
          }
          if (imageAlt) {
            html=html.replace(/(<meta property="og:image:alt" content=")[^"]*/g,(_match,prefix)=>prefix+escapeHtml(imageAlt));
          }
          html=html.replace('</head>',headers+'</head>');
          const target=path==='/404.html'?resolve(out,'404.html'):resolve(out,'.'+path,'index.html');
          await mkdir(resolve(target,'..'),{recursive:true});
          await writeFile(target,html);
        }
        const description='Catálogo y experiencia en vivo de aforo, proyecto académico de Arquitectura de Software.';
        const hero=selectFeaturedEvent(EVENTS,new Date(DEMO_REFERENCE_DATE))?.image.photography;
        await Promise.all([
          write('/','aforo — El pulso de lo que vivimos',description,indexable,true,
            '/og-web.jpg',hero?.heroSrcSet??hero?.srcSet,'aforo — Experiencias y entretenimiento en vivo en el Perú'),
          write('/eventos','Cartelera y exploración · AFORO',description,indexable,true,'/og-web.jpg'),
          write('/escena-local','Escena Local · Perú · AFORO','Explora conciertos y eventos por departamento, provincia, ciudad y recinto en todo el Perú.',indexable,true,'/og-web.jpg'),
          write('/404.html','Página no encontrada · AFORO',description,false,false,'/og-web.jpg'),
          ...EVENTS.map(event=>write('/eventos/'+event.slug,event.title+' | AFORO',
            `${event.city} · ${event.venue}. Descubre ${event.title} y consigue tus entradas en AFORO.`,false,true,
            '/api/v1/catalog/og-image?slug='+encodeURIComponent(event.slug),event.image.photography?.srcSet,`${event.title} en ${event.city} · AFORO`)),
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
