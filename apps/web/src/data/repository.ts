// Capa de acceso a datos. HOY lee los eventos de demostración locales con una latencia simulada
// para poder construir los estados de carga y error. Cuando exista backend, solo se cambia este archivo.
import { EVENTS, GENRES, type Accent, type AforoEvent } from './events';
import type { EventImage, EventPhotography } from './events';
import { apiOrigin, coreEnabled, coreRequest } from '../lib/commerce/core-client';

type NationalMedia = {
  src?:string; srcSet?:string; position?:string; alt:string;
  kind:'artist'|'environment'|'illustration'|'pending';
  pending?:boolean; reason?:string;
  displayTitle?:string; displayArtist?:string;
  credit?:EventPhotography['credit'];
};
let localMedia: Partial<Record<string,NationalMedia | true>> = {};
let mediaLoadPromise: Promise<Partial<Record<string,NationalMedia | true>>> | undefined;

async function ensureNationalMedia(): Promise<Partial<Record<string,NationalMedia | true>>> {
  if (!mediaLoadPromise) {
    mediaLoadPromise = import('./national-media.json').then(mod => {
      localMedia = (mod.default ?? mod) as Record<string,NationalMedia | true>;
      return localMedia;
    });
  }
  return mediaLoadPromise;
}

function nationalImage(id: string, fallback: EventImage): EventImage {
  const media=localMedia[id];
  if (!media) return {...fallback,pendingPhoto:true};
  if (media===true) {
    const base='/img/national-024/'+id;
    return {...fallback,illustration:true,responsive:{src:base+'-640.webp',srcSet:base+'-480.webp 480w, '+base+'-640.webp 640w'}};
  }
  if (media.pending || media.kind==='pending') {
    return {...fallback,alt:media.alt,pendingPhoto:true};
  }
  const {src,srcSet,position='50% 40%',alt,kind,credit}=media;
  if (kind==='illustration' || !credit || !src || !srcSet)
    return {...fallback,alt,position,pendingPhoto:true};
  return {...fallback,position,photography:{src,srcSet,portrait:src,portraitSrcSet:srcSet,position,alt,kind,credit}};
}

export const SIMULATED_LATENCY_MS = 500;
export const usesPublishedCatalog=coreEnabled && import.meta.env?.VITE_AFORO_PUBLISHED_CATALOG==='1';

export function initialCatalog(search:string):AforoEvent[] | undefined {
  if (!usesPublishedCatalog && new URLSearchParams(search).get('simular')!=='error') return EVENTS;
}

export interface FetchOptions {
  /** Solo para pruebas visuales: fuerza el estado de error (?simular=error). */
  simulate?: 'error' | null;
  signal?: AbortSignal;
}

export async function fetchEvents(opts: FetchOptions = {}): Promise<AforoEvent[]> {
  if (opts.simulate==='error') await new Promise((resolve) => setTimeout(resolve, SIMULATED_LATENCY_MS));
  if (opts.simulate === 'error') throw new Error('Error simulado al cargar los eventos');
  if (!usesPublishedCatalog) return EVENTS;
  const [events] = await Promise.all([
    coreRequest<PublishedEvent[]>('/catalog/published', undefined, undefined, undefined, opts.signal),
    ensureNationalMedia(),
  ]);
  return events.map(event => publishedEvent(event));
}

interface PublishedEvent {
  id:string; slug:string; title:string; startsOn:string; time?:string; artist?:string; description?:string; category?:string;
  venue:{name?:string;city?:string;district?:string;address?:string;latitude?:number;longitude?:number};
  demo?:boolean; territory?:AforoEvent['territory']; originalSlug?:string; tags?:string[]; accent?:Accent;
  sectors:{id:string;name:string;priceCents:number;capacity:number;available:number}[];
  images?:{cover?:string;banner?:string};
}
/**
 * La cartelera académica original se publica en Core mediante Studio con el mismo título y género.
 * Al reconocerla se conserva su ficha editorial, imágenes y diseño locales; Core aporta el identificador publicado,
 * los precios y la disponibilidad real. Los eventos nuevos de Studio siguen usando la proyección genérica.
 */
export function publishedEvent(event:PublishedEvent, originals:AforoEvent[]=EVENTS):AforoEvent {
  const original=originals.find(item=>event.demo
    ? item.slug===event.originalSlug
    : item.title===event.title && (!event.category || item.genre===event.category));
  const time=typeof event.time==='string' && /^\d{2}:\d{2}$/.test(event.time) ? event.time : '00:00';
  const startsAt=event.startsOn+'T'+time+':00-05:00';
  if (original) {
    const live=new Map(event.sectors.map(sector=>[sector.id,sector]));
    const tiers=original.tiers.map(tier=>{
      const sector=live.get(tier.id);
      if (!sector || sector.available<=0) return {...tier,status:'sold_out' as const,remaining:0};
      const remaining=sector.capacity>0?Math.round(100*sector.available/sector.capacity):0;
      return {...tier,price:sector.priceCents/100,remaining,status:remaining<=15?'few' as const:'available' as const};
    });
    const soldOut=tiers.every(tier=>tier.status==='sold_out');
    return {...original,id:event.id,tiers,
      ...(event.demo?{startsAt,coordinates:'',address:event.venue.address??'',territory:event.territory,
        academicDemo:true, description:event.description?[event.description]:original.description}:{}),
      ...(soldOut?{sale:'agotado' as const,saleLabel:'Agotado · DEMO'}:{})};
  }

  const tiers=event.sectors.map(sector=>({
    id:sector.id,name:sector.name,note:'',price:sector.priceCents/100,
    status:sector.available<=0?'sold_out' as const:'available' as const,
    remaining:sector.capacity>0?Math.round(100*sector.available/sector.capacity):0,
  }));
  const venue=event.venue;
  const image=(id?:string)=>typeof id==='string' && /^[a-f0-9-]{36}$/.test(id)
    ? apiOrigin()+'/api/v1/catalog/media?id='+encodeURIComponent(id) : '/img/aforo-published.svg';
  const photo=image(event.images?.banner??event.images?.cover);
  const soldOut=tiers.every(tier=>tier.status==='sold_out');
  const curated = event.demo ? localMedia[event.id] : undefined;
  const curatedMeta = curated && curated !== true ? curated : undefined;
  return {id:event.id,slug:event.slug,code:event.id,kicker:'AFORO',title:curatedMeta?.displayTitle ?? event.title,
    artist:curatedMeta?.displayArtist ?? (typeof event.artist==='string'?event.artist:''),
    genre:GENRES.find(genre=>genre.id===event.category)?.id??'festivales',tags:event.tags??[],
    academicDemo:event.demo===true,territory:event.territory,
    city:typeof venue.city==='string'?venue.city:'',district:venue.district??'',venue:typeof venue.name==='string'?venue.name:'',
    address:typeof venue.address==='string'?venue.address:'',
    coordinates:!event.demo && typeof venue.latitude==='number' && typeof venue.longitude==='number'?venue.latitude+','+venue.longitude:'',
    startsAt,doors:'',ageRule:event.demo?'Evento académico DEMO':'',
    description:typeof event.description==='string'?[event.description]:[],lineup:[],tiers,
    editorialTag:event.demo?'Simulación académica · DEMO':'AFORO',acoustic:'',sale:soldOut?'agotado':'general',saleLabel:soldOut?'Agotado':'En venta',
    image:event.demo ? nationalImage(event.id,{photo,poster:image(event.images?.cover??event.images?.banner),alt:'Ilustración del evento DEMO'})
      : {photo,poster:image(event.images?.cover??event.images?.banner),alt:'Portada del evento'},accent:event.accent??'orange'};
}
