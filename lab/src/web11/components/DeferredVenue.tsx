import { lazy, Suspense, useEffect, useRef, useState, type ComponentProps } from 'react';
import type { VenueStageMap } from './VenueStageMap';

const Map=lazy(()=>import('./VenueStageMap').then(module=>({default:module.VenueStageMap})));

export function DeferredVenue(props:ComponentProps<typeof VenueStageMap>) {
  const [active,setActive]=useState(false);
  const root=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    if(active)return;
    if(!root.current || !('IntersectionObserver' in window)){setActive(true);return;}
    const observer=new IntersectionObserver(([entry])=>{
      if(entry?.isIntersecting)setActive(true);
    },{rootMargin:'320px'});
    observer.observe(root.current);
    return ()=>observer.disconnect();
  },[active]);
  return <div ref={root}>
    {active ? <Suspense fallback={<p role="status">Cargando mapa…</p>}><Map {...props}/></Suspense>
      : <button type="button" className="btn btn--outline" onClick={()=>setActive(true)}>Mostrar mapa del recinto</button>}
  </div>;
}
