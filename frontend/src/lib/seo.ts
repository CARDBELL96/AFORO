import { useEffect } from 'react';
import type { Match } from '../router';
import { legalPages } from '../data/legal';
import { useStore } from './store';

export function siteOrigin(value:string|undefined):string|undefined {
  if (!value) return;
  try {
    const url=new URL(value);
    if(url.origin===value && url.protocol==='https:' && !url.username && !url.password) return value;
  } catch { /* Leave canonical unset for an unconfigured environment. */ }
}
export function indexablePage(path:string,indexing:boolean,origin?:string) {
  return Boolean(indexing && origin && (path==='/' || path==='/eventos'));
}

function meta(attribute:'name'|'property',name:string,content:string) {
  const node=document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${name}"]`) ?? document.createElement('meta');
  node.setAttribute(attribute,name);
  node.content=content;
  if(!node.isConnected)document.head.append(node);
}

export function PageMetadata({route}:{route:Match}) {
  const {events}=useStore();
  const event=route.name==='event'?events.find(item=>item.slug===route.slug):undefined;
  useEffect(()=>{
    const origin=siteOrigin(import.meta.env?.VITE_AFORO_SITE_ORIGIN);
    let title='AFORO — El pulso de lo que vivimos';
    let description='Explora el catálogo académico de conciertos y festivales de AFORO. Compra y entradas de demostración.';
    let path:string|undefined;
    if(route.name==='home') path='/';
    if(route.name==='events'){title='Cartelera y exploración · AFORO';path='/eventos';}
    if(route.name==='legal'){
      title=legalPages[route.id].title+' · AFORO';description=legalPages[route.id].paragraphs[0];path='/legal/'+route.id;
    }
    if(route.name==='event'){
      title=event ? event.title+' · AFORO' : 'Evento no disponible · AFORO';
      description=event ? `Ficha académica de ${event.title} en el catálogo de AFORO. Sin venta oficial.` : 'Consulta la cartelera de AFORO.';
      if(event)path='/eventos/'+event.slug;
    }
    if(route.name==='account') {
      const labels={ingresar:'Iniciar sesión',registro:'Crear cuenta',verificar:'Verificar correo',
        recuperar:'Recuperar contraseña',restablecer:'Restablecer contraseña',perfil:'Mi perfil'};
      title=labels[route.screen]+' · AFORO';
    }
    if(route.name==='checkout')title='Compra simulada · AFORO';
    if(route.name==='confirmation')title='Confirmación de compra simulada · AFORO';
    if(route.name==='notfound')title='Página no encontrada · AFORO';
    if(!path)description='Página de AFORO, proyecto académico de Arquitectura de Software.';
    const canonical=path && origin ? origin+path : undefined;
    const canIndex=path && indexablePage(path,import.meta.env?.VITE_AFORO_INDEXABLE==='1',origin);
    document.title=title;
    meta('name','description',description);
    meta('name','robots',canIndex?'index, follow':'noindex, follow');
    meta('property','og:type','website');
    meta('property','og:title',title);
    meta('property','og:description',description);
    meta('name','twitter:card','summary');
    meta('name','twitter:title',title);
    meta('name','twitter:description',description);
    document.head.querySelector('link[rel="canonical"]')?.remove();
    document.head.querySelector('meta[property="og:url"]')?.remove();
    const photo=event?.image.photography?.src ?? event?.image.photo;
    const image=origin && photo?.startsWith('/') && !photo.startsWith('//') ? origin+photo : undefined;
    for (const [attribute,key] of [['property','og:image'],['name','twitter:image']] as const) {
      document.head.querySelector(`meta[${attribute}="${key}"]`)?.remove();
      if(image) meta(attribute,key,image);
    }
    if(canonical){
      const link=document.createElement('link');link.rel='canonical';link.href=canonical;document.head.append(link);
      meta('property','og:url',canonical);
    }
  },[event,route]);
  return null;
}
