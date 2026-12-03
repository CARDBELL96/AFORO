import { publicLabel } from '../lib/presentation';
import { useState, useId, type CSSProperties } from 'react';
import type { AforoEvent } from '../data/events';
import { EVENT_PHOTOGRAPHY } from '../data/photography';
import { displayTier, planBlocks, sectorColor, templateLabel, venueConfig } from '../lib/venue';
import { formatPrice } from '../lib/format';
export function VenueStageMap({event,selectedTierId,onSelectTier}:{event:AforoEvent;selectedTierId:string;onSelectTier:(id:string)=>void}) {
 const patternId=useId().replaceAll(":","");
 const config=venueConfig(event),[zoom,setZoom]=useState(1);
 const order: Record<string,number> = {preferente:0,general:1,panoramica:2};
 const tiers=[...event.tiers].sort((a,b)=>(order[a.id]??3)-(order[b.id]??3));
 const active=tiers.find(t=>t.id===selectedTierId),index=tiers.findIndex(t=>t.id===selectedTierId);
 const reference=EVENT_PHOTOGRAPHY[index===0?'rufus-du-sol-after-dark':index===1?'grupo-5-fiesta-nortena':'coldplay-colors-experience']!;
 return <div className="venue-map" data-template={config.template}>
 <header><div><span className="eyebrow">{templateLabel[config.template]} · Diseño referencial</span><p className="venue-subtitle">Sectores y accesos · Plano ilustrativo</p></div><div className="venue-zoom"><button onClick={()=>setZoom(z=>Math.max(1,z-.25))} disabled={zoom===1} aria-label="Alejar mapa">−</button><output aria-label="Zoom">{Math.round(zoom*100)}%</output><button onClick={()=>setZoom(z=>Math.min(2,z+.25))} disabled={zoom===2} aria-label="Acercar mapa">+</button><button onClick={()=>setZoom(1)}>Restablecer</button></div></header>
 <div className={`venue-canvas ${zoom>1?'is-zoomed':''}`}><svg style={{width:`${zoom*100}%`}} viewBox="0 0 900 460" role="group" aria-label={`Sectores de ${publicLabel(event.title)}`}>
 <defs><pattern id={patternId} width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 8L8 0" stroke="#aaa" strokeWidth="1"/></pattern></defs>
 {config.template==='arena'?<><ellipse cx="450" cy="230" rx="397" ry="215" fill="#171a1e" stroke="#4b5058"/><ellipse cx="450" cy="230" rx="292" ry="132" fill="none" stroke="#555b63" strokeDasharray="3 7"/></>:<path d={config.template==='auditorium'?'M250 22H650Q825 55 878 218L870 385Q450 480 30 385L22 218Q75 55 250 22Z':'M142 28H758L820 420H80Z'} fill="#171a1e" stroke="#555b63"/>}
 {config.template==='arena'?<><rect x="103" y="165" width="70" height="130" rx="7" fill="#eee7db"/><text transform="translate(145 230) rotate(-90)" textAnchor="middle" style={{fill:'#101114'}}>ESCENARIO</text>{config.runway&&<path d="M173 214H247V246H173Z" fill="#eee7db"/>}</>:<><rect x="305" y="26" width="290" height="65" rx="8" fill="#eee7db"/><text x="450" y="64" textAnchor="middle" style={{fill:'#101114'}}>ESCENARIO</text></>}
 {tiers.map((tier,i)=>{const sold=tier.status==='sold_out',selected=selectedTierId===tier.id;
 const codes=planBlocks(config.template,i).map(block=>block.code).join(' ');
 return <g key={tier.id} role="button" tabIndex={sold?-1:0} aria-disabled={sold} aria-pressed={selected} aria-label={`${codes}, ${displayTier(tier.name)}, ${formatPrice(tier.price)}${sold?', agotado':tier.status==='few'?', últimas entradas':''}`} style={{'--sector-color':sectorColor(tier.id)} as CSSProperties} className={`venue-zone ${selected?'selected':''} ${sold?'sold':''} ${tier.status==='few'?'few':''}`} onClick={()=>!sold&&onSelectTier(tier.id)} onKeyDown={e=>{if(!sold&&(e.key==='Enter'||e.key===' ')){e.preventDefault();onSelectTier(tier.id)}}}>
 {planBlocks(config.template,i).map(block=><g key={block.code}><path d={block.path}/>{sold&&<path d={block.path} style={{fill:`url(#${patternId})`,fillOpacity:.7,stroke:'none'}}/>}{block.seats?.map((seat,j)=><rect key={j} x={seat.x-2} y={seat.y-1.5} width="4" height="3" rx="1" fill="currentColor" opacity=".55"/>)}<text x={block.x} y={block.y} textAnchor="middle" className="venue-block-label">{block.code}</text></g>)}
 </g>})}
 {config.template==='open-air'&&<g fill="none" stroke="#747b83"><path d="M190 110H710M190 213H710M190 313H406M494 313H710" strokeWidth="2"/><path d="M160 115L120 400M740 115L780 400" strokeDasharray="4 7"/><path d="M350 96V106M550 96V106"/></g>}
 <g className="venue-technical"><rect x={config.template==='arena'?650:416} y={config.template==='arena'?211:config.template==='open-air'?300:395} width="68" height={config.template==='open-air'?20:35} rx="4"/><text x={config.template==='arena'?684:450} y={config.template==='arena'?232:config.template==='open-air'?314:417} textAnchor="middle">FOH</text></g>
 <text x="125" y="446" className="venue-access">↗ ACCESO A</text><text x="675" y="446" className="venue-access">ACCESO B ↖</text>
 </svg></div>
 <p className="venue-legend">● Seleccionado · ○ Disponible · ┄ Últimas entradas · ▨ Agotado · Espacios entre sectores: pasillos</p>
 <div className="venue-options">{event.tiers.map(t=><button key={t.id} style={{'--sector-color':sectorColor(t.id)} as CSSProperties} disabled={t.status==='sold_out'} aria-pressed={t.id===selectedTierId} onClick={()=>onSelectTier(t.id)}><i aria-hidden="true" />{displayTier(t.name)} · {formatPrice(t.price)}{t.status==='sold_out'?' · Agotado':t.id===selectedTierId?' · Seleccionado':t.status==='few'?' · Últimas':''}</button>)}</div>
 {active&&<figure className="sector-view"><img src={reference.src} alt="Vista ilustrativa de un concierto; no es el recinto del evento" loading="lazy"/><figcaption><strong>{displayTier(active.name)} · {index===0?'Cercanía escénica':index===1?'Perspectiva intermedia':'Vista panorámica'}</strong><span>Imagen ilustrativa de archivo. No garantiza ubicación ni visibilidad.</span><a href={reference.credit.details}>Foto: {reference.credit.author} · {reference.credit.license}</a></figcaption></figure>}
 <p className="event-demo">Simulación académica · Sin venta oficial. Butacas dibujadas como referencia, sin selección individual.</p>
 </div>
}
