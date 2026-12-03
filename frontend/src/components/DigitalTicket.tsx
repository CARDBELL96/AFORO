import { publicLabel, ticketReference } from '../lib/presentation';
import { useMemo, useState } from 'react';
import type { AforoEvent } from '../data/events';
import type { WalletTicket } from '../lib/commerce/contracts';
import { qrGeometry, ticketSvg } from '../lib/commerce/qr';
import { ticketToken, ticketEvent, ticketState } from '../lib/commerce/wallet';
import { formatPrice } from '../lib/format';
import { displayTier } from '../lib/venue';
import { Link } from '../router';
import { Photo, PhotoCredit } from './Photo';

export function TicketQr({ticket,large=false}:{ticket:WalletTicket;large?:boolean}) {
  const geometry=useMemo(()=>qrGeometry(ticketToken(ticket)),[ticket.ticketId,ticket.demoToken]);
  return <svg className={`ticket-qr ${large?'is-large':''}`} viewBox={`0 0 ${geometry.size} ${geometry.size}`} shapeRendering="crispEdges" role="img" aria-label="QR de identificador DEMO; sin validez de ingreso"><rect width={geometry.size} height={geometry.size} fill="#fff"/><path d={geometry.path} fill="#000"/></svg>;
}
export function DigitalTicket({ticket,events,onQr,onDelete,onClose}:{ticket:WalletTicket;events:AforoEvent[];onQr:()=>void;onDelete:()=>void;onClose:()=>void}) {
  const event=ticketEvent(ticket,events),image=ticket.image??event?.image;
  const [notice,setNotice]=useState(''),[downloading,setDownloading]=useState(false);
  const download=async()=>{
    setDownloading(true);setNotice('');
    try {
      let imageData='';
      if(image) {
        try {
          const src=image.photography?.src??image.photo;
          const response=await fetch(src);if(!response.ok)throw new Error('Imagen no disponible');
          imageData=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=reject;response.blob().then(blob=>reader.readAsDataURL(blob)).catch(reject);});
        }catch {setNotice('La fotografía no estaba disponible; el boleto se descarga con tus datos y QR.');}
      }
      const url=URL.createObjectURL(new Blob([ticketSvg({...ticket,image},imageData)],{type:'image/svg+xml;charset=utf-8'}));
      const a=document.createElement('a');a.href=url;a.download=`AFORO-${ticketReference(ticket.ticketId)}.svg`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch {setNotice('No pudimos descargar el boleto. Vuelve a intentarlo.');}
    finally {setDownloading(false);}
  };
  return <div className="digital-ticket-wrap"><article className="digital-ticket">
    <div className="digital-ticket__photo">{image?<Photo image={image} eager/>:<div className="ticket-archive-art"><span>AFORO</span><small>ARCHIVO DE EXPERIENCIAS</small></div>}<div className="digital-ticket__photo-title"><span>AFORO / WALLET</span><h3>{publicLabel(ticket.artist)}</h3></div></div>
    <div className="digital-ticket__body"><span className="wallet-state">{publicLabel(ticketState(ticket,events,Date.now()))}</span><p className="ticket-event-title">{publicLabel(ticket.eventTitle)}</p><dl><div><dt>FECHA Y HORA</dt><dd>{ticket.dateFormatted}</dd></div><div><dt>CIUDAD / RECINTO</dt><dd>{ticket.city} · {publicLabel(ticket.venue)}</dd></div><div><dt>SECTOR</dt><dd>{displayTier(ticket.zoneName)}</dd></div><div><dt>TITULAR</dt><dd>{publicLabel(ticket.holderName)}</dd></div></dl><code className="ticket-id">{ticketReference(ticket.ticketId)}</code></div>
    <div className="ticket-perforation" aria-hidden="true"/><div className="digital-ticket__access"><button className="qr-open" onClick={onQr} aria-label="Ampliar QR"><TicketQr ticket={ticket}/><span>Ampliar QR ↗</span></button><div><strong>Tu boleto digital.</strong><p>Una entrada · {formatPrice(ticket.pricePaid)}</p><small>Simulación académica.<br/>Sin validez de ingreso.</small></div></div>
  </article>
  <div className="wallet-actions"><button className="btn btn--accent" disabled={downloading} onClick={()=>void download()}>{downloading?'Preparando…':'Descargar boleto · SVG'}</button>{event?<Link className="link-btn" to={`/eventos/${event.slug}`} onClick={onClose}>Ver evento →</Link>:<span className="wallet-muted">Evento fuera del catálogo actual</span>}<button className="link-btn" onClick={onDelete}>Eliminar pase local</button></div>
  {notice&&<p role="status" className="wallet-muted">{notice}</p>}{image&&<PhotoCredit image={image}/>}</div>;
}
