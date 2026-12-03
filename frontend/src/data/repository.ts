// Capa de acceso a datos. HOY lee los eventos de demostración locales con una latencia simulada
// para poder construir los estados de carga y error. Cuando exista backend, solo se cambia este archivo.
import { EVENTS, type AforoEvent } from './events';
import { apiOrigin, coreEnabled, coreRequest } from '../lib/commerce/core-client';

export const SIMULATED_LATENCY_MS = 500;

export function initialCatalog(search:string):AforoEvent[] | undefined {
  const published=coreEnabled && import.meta.env?.VITE_AFORO_PUBLISHED_CATALOG==='1';
  if (!published && new URLSearchParams(search).get('simular')!=='error') return EVENTS;
}

export interface FetchOptions {
  /** Solo para pruebas visuales: fuerza el estado de error (?simular=error). */
  simulate?: 'error' | null;
}

export async function fetchEvents(opts: FetchOptions = {}): Promise<AforoEvent[]> {
  const published=coreEnabled && import.meta.env?.VITE_AFORO_PUBLISHED_CATALOG==='1';
  if (opts.simulate==='error') await new Promise((resolve) => setTimeout(resolve, SIMULATED_LATENCY_MS));
  if (opts.simulate === 'error') throw new Error('Error simulado al cargar los eventos');
  if (!published) return EVENTS;
  const events = await coreRequest<PublishedEvent[]>('/catalog/published');
  return events.map(event => publishedEvent(event));
}

interface PublishedEvent {
  id:string; slug:string; title:string; startsOn:string; time?:string; artist?:string; description?:string; category?:string;
  venue:{name?:string;city?:string;address?:string;latitude?:number;longitude?:number};
  sectors:{id:string;name:string;priceCents:number;capacity:number;available:number}[];
  images?:{cover?:string;banner?:string};
}
/**
 * La cartelera académica original se publica en Core mediante Studio con el mismo título y género.
 * Al reconocerla se conserva su ficha editorial, imágenes y diseño locales; Core aporta el identificador publicado,
 * los precios y la disponibilidad real. Los eventos nuevos de Studio siguen usando la proyección genérica.
 */
export function publishedEvent(event:PublishedEvent, originals:AforoEvent[]=EVENTS):AforoEvent {
  const original=originals.find(item=>item.title===event.title && (!event.category || item.genre===event.category));
  if (original) {
    const live=new Map(event.sectors.map(sector=>[sector.id,sector]));
    const tiers=original.tiers.map(tier=>{
      const sector=live.get(tier.id);
      if (!sector || sector.available<=0) return {...tier,status:'sold_out' as const,remaining:0};
      const remaining=sector.capacity>0?Math.round(100*sector.available/sector.capacity):0;
      return {...tier,price:sector.priceCents/100,remaining,status:remaining<=15?'few' as const:'available' as const};
    });
    const soldOut=tiers.every(tier=>tier.status==='sold_out');
    return {...original,id:event.id,tiers,...(soldOut?{sale:'agotado' as const,saleLabel:'Agotado · DEMO'}:{})};
  }
  const time=typeof event.time==='string' && /^\d{2}:\d{2}$/.test(event.time) ? event.time : '00:00';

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
  return {id:event.id,slug:event.slug,code:event.id,kicker:'AFORO',title:event.title,
    artist:typeof event.artist==='string'?event.artist:'',genre:'festivales',tags:[],
    city:typeof venue.city==='string'?venue.city:'',district:'',venue:typeof venue.name==='string'?venue.name:'',
    address:typeof venue.address==='string'?venue.address:'',
    coordinates:typeof venue.latitude==='number' && typeof venue.longitude==='number'?venue.latitude+','+venue.longitude:'',
    startsAt:event.startsOn+'T'+time+':00-05:00',doors:'',ageRule:'',
    description:typeof event.description==='string'?[event.description]:[],lineup:[],tiers,
    editorialTag:'AFORO',acoustic:'',sale:soldOut?'agotado':'general',saleLabel:soldOut?'Agotado':'En venta',
    image:{photo,poster:image(event.images?.cover??event.images?.banner),alt:'Portada del evento'},accent:'orange'};
}
