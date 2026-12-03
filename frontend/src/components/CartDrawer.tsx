import { coreEnabled, identityEnabled } from '../lib/commerce/core-client';
import { publicLabel } from '../lib/presentation';
import { useEffect, useRef, useState } from 'react';
import { Link, navigate, useRoute } from '../router';
import { cartCount, resolveLines } from '../lib/cart';
import { useDialog } from '../lib/hooks';
import { dateLabel, formatPrice } from '../lib/format';
import { useStore } from '../lib/store';
import { demoCommerce } from '../lib/commerce/demo';
import { displayTier } from '../lib/venue';
import { Icon } from './Icon';
import { Photo } from './Photo';
import { Stepper } from './Stepper';

export function CartDrawer() {
  const {cartOpen,setCartOpen,lines,events,eventsState,setQty,removeFromCart,clearCart,selectTickets,selectionState,cartUnitCents}=useStore();
  const [confirmClear,setConfirmClear]=useState(false),[error,setError]=useState('');
  const ref=useRef<HTMLElement>(null); const close=()=>setCartOpen(false);
  useDialog(ref,cartOpen,close);
  const {search}=useRoute();
  useEffect(()=>{if(!cartOpen){setConfirmClear(false);setError('');}},[cartOpen]);
  const ready=eventsState.status==='ready',resolved=resolveLines(lines,events);
  const unavailable=ready?lines.filter(l=>!resolved.some(r=>r.line===l)):[];
  const checkout=()=>{
    if(identityEnabled){
      selectTickets(resolved.map(({line,tier})=>({line,unitCents:cartUnitCents(line,Math.round(tier.price*100))})),'checkout',close);
      return;
    }
    try{if(!coreEnabled)demoCommerce.begin(lines,events,Date.now(),true);close();navigate('/checkout');}catch(e){setError(e instanceof Error?e.message:'Revisa tu carrito.');}};
  return <div className="drawer commerce-cart" data-open={cartOpen} aria-hidden={!cartOpen} inert={!cartOpen}>
    <div className="drawer__scrim" onClick={close}/>
    <aside ref={ref} className="drawer__panel" role="dialog" aria-modal="true" aria-labelledby="cart-title" tabIndex={-1}>
      <header className="drawer__head"><div><span className="eyebrow">LA NOCHE EMPIEZA AQUÍ</span><h2 id="cart-title" className="drawer__title">Tu selección <span className="drawer__count">{cartCount(lines)}</span></h2></div><button className="icon-btn" onClick={close} aria-label="Cerrar carrito"><Icon name="close"/></button></header>
      <div className="drawer__body">
        {search.includes('checkout=')&&<p className="commerce-alert" role="status">La sesión de compra terminó o cambió tu selección. Tus entradas siguen en el carrito; puedes iniciar otra simulación.</p>}
        {identityEnabled&&selectionState.error&&cartOpen&&<p className="commerce-alert" role="alert">{selectionState.error}</p>}
        {!ready&&lines.length>0&&<p role="status">Cargando tus entradas…</p>}
        {ready&&lines.length===0&&<div className="drawer__empty"><p className="drawer__empty-big">Tu próxima<br/>gran noche.</p><p>Elige una experiencia para comenzar.</p><Link to="/eventos" className="btn btn--solid" onClick={close}>Ir a la cartelera →</Link></div>}
        <ul className="cart-lines">{resolved.map(({line,event,tier})=><li key={`${line.eventId}:${line.tierId}`} className="cart-line">
          <Link to={`/eventos/${event.slug}`} className="cart-line__thumb" onClick={close} aria-label={`Ver ${publicLabel(event.title)}`}><Photo image={event.image} mode="poster"/></Link>
          <div className="cart-line__info"><p className="cart-line__date">{dateLabel(event)} · {event.city}</p><p className="cart-line__title">{publicLabel(event.artist)}</p><p className="cart-line__tier">{displayTier(tier.name)} · {formatPrice(cartUnitCents(line,Math.round(tier.price*100))/100)} c/u</p><div className="cart-line__ctrl"><Stepper value={line.qty} min={0} onChange={q=>setQty(line.eventId,line.tierId,q)} label={`${displayTier(tier.name)} de ${publicLabel(event.title)}`}/><button className="link-btn" onClick={()=>removeFromCart(line.eventId,line.tierId)}>Quitar</button></div></div><p className="cart-line__sum">{formatPrice(cartUnitCents(line,Math.round(tier.price*100))*line.qty/100)}</p>
        </li>)}</ul>
        {unavailable.length>0&&<div className="commerce-alert"><p>Hay selecciones que ya no están disponibles.</p><button className="link-btn" onClick={()=>unavailable.forEach(l=>removeFromCart(l.eventId,l.tierId))}>Quitar no disponibles</button></div>}
        {error&&<p className="commerce-alert" role="alert">{error}</p>}
      </div>
      {resolved.length>0&&<footer className="drawer__foot"><div className="drawer__sum"><span>Total referencial · Sin cargos adicionales</span><strong>{formatPrice(resolved.reduce((sum,{line,tier})=>sum+cartUnitCents(line,Math.round(tier.price*100))*line.qty,0)/100)}</strong></div><p className="drawer__fine">Simulación académica · Sin venta oficial. Este carrito no reserva inventario ni inicia una cuenta regresiva.</p><button className="btn btn--solid btn--block" onClick={checkout} disabled={unavailable.length>0 || selectionState.busy}>Continuar con la compra →</button>
        {confirmClear?<div className="cart-clear" role="group" aria-label="Confirmar vaciado"><p>¿Quitar todas tus selecciones?</p><button className="link-btn" onClick={()=>{clearCart();setConfirmClear(false);}}>Sí, vaciar carrito</button><button className="link-btn" onClick={()=>setConfirmClear(false)}>Conservar entradas</button></div>:<button className="link-btn link-btn--center" onClick={()=>setConfirmClear(true)}>Vaciar carrito</button>}
      </footer>}
    </aside>
  </div>;
}
