import { publicLabel } from '../lib/presentation';
import { Link } from '../router';
import { demoCommerce } from '../lib/commerce/demo';
import { formatPrice } from '../lib/format';
import { displayTier } from '../lib/venue';
import { useStore } from '../lib/store';
import { Photo, PhotoCredit } from '../components/Photo';
import { useEffect } from 'react';
export function Confirmation({orderId}:{orderId:string}) {
  const order=demoCommerce.getOrder(orderId),{setTicketsOpen,commerceError}=useStore();
  useEffect(()=>{window.scrollTo({top:0,behavior:'instant'});},[orderId]);
  if(!order)return <div className="commerce-page commerce-empty"><h1>Pedido no encontrado.</h1><p>Los pedidos de demostración se conservan únicamente en este navegador.</p><Link to="/eventos" className="btn btn--accent">Volver a la cartelera</Link></div>;
  return <div className="commerce-page confirmation"><span className="eyebrow">COMPRA DE DEMOSTRACIÓN / COMPLETADA</span><div className="confirmation-mark" aria-hidden="true">✓</div><h1>Nos vemos<br/><em>en la música.</em></h1><p>Tu pago simulado fue aprobado. Guardamos {order.tickets.length} {order.tickets.length===1?'boleto individual':'boletos individuales'} en AFORO Wallet.</p><code className="order-code">Pedido {order.id}</code>
    {commerceError&&<p className="commerce-alert" role="alert">{commerceError}</p>}
    <div className="confirmation-events">{order.lines.map(line=><article key={`${line.eventId}:${line.tierId}`}><Photo image={line.image}/><div><span className="eyebrow">{line.city}</span><h2>{publicLabel(line.artist)}</h2><p>{line.qty} × {displayTier(line.tierName)}</p><strong>{formatPrice(line.qty*line.unitPriceCents/100)}</strong></div><PhotoCredit image={line.image}/></article>)}</div>
    <p className="confirmation-total">Total simulado <strong>{formatPrice(order.totalCents/100)}</strong></p><div className="confirmation-actions"><button className="btn btn--accent" onClick={()=>setTicketsOpen(true)}>Abrir Mis entradas →</button><Link to="/eventos" className="btn btn--outline">Seguir explorando</Link></div><p className="commerce-disclaimer">Simulación académica · Sin cobros, venta oficial ni validez de ingreso.</p></div>;
}
