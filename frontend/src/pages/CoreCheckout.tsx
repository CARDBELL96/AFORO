import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useStore } from '../lib/store';
import { resolveLines } from '../lib/cart';
import { formatPrice,formatLongDate,formatTime } from '../lib/format';
import { publicLabel } from '../lib/presentation';
import { coreRequest, CoreError } from '../lib/commerce/core-client';
import { Photo, PhotoCredit } from '../components/Photo';

interface Hold {id:string;unitCents:number;expiresAt:string;status:string;}
interface Result {order:{id:string;totalCents:number};tickets:{id:string;token:string}[];}
interface LocalAttempt {selection:string;holdKey:string;paymentKey:string;method?:string;}
const sessionKey='aforo.core.session';
const attemptKey='aforo.core.checkout';
function loadAttempt():LocalAttempt|null {
  try {return JSON.parse(sessionStorage.getItem(attemptKey)??'null');} catch {return null;}
}
export function CoreCheckout() {
  const {lines,events,eventsState,setCartOpen,removeFromCart,addDemoTicket,setTicketsOpen}=useStore();
  const selection=resolveLines(lines,events)[0];
  const eligible=lines.length===1 && selection && selection.line.qty<=4;
  const fingerprint=eligible?JSON.stringify(selection.line):'';
  const [attempt,setAttempt]=useState(loadAttempt);
  const [hold,setHold]=useState<Hold|null>(null);
  const [order,setOrder]=useState<Result|null>(null);
  const [method,setMethod]=useState('card');
  const [holder,setHolder]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [now,setNow]=useState(Date.now);
  const guard=useRef(false);
  useEffect(()=>{
    const timer=setInterval(()=>setNow(Date.now()),1000);
    return ()=>clearInterval(timer);
  },[]);
  const activeAttempt=attempt?.selection===fingerprint?attempt:null;
  async function reserve() {
    if (!eligible || guard.current) return;
    guard.current=true;setBusy(true);setError('');
    try {
      let token=sessionStorage.getItem(sessionKey);
      if (!token) {
        token=(await coreRequest<{token:string}>('/identity/demo-session',{role:'FAN'})).token;
        sessionStorage.setItem(sessionKey,token);
      }
      const existing=activeAttempt;
      const next=existing??{selection:fingerprint,holdKey:crypto.randomUUID(),paymentKey:crypto.randomUUID()};
      sessionStorage.setItem(attemptKey,JSON.stringify(next));
      setAttempt(next);
      if (next.method) setMethod(next.method);
      const catalog=await coreRequest<{id:string;sectors:{id:string}[]}[]>('/catalog/events');
      if (!catalog.some(item=>item.id===selection.event.id && item.sectors.some(sector=>sector.id===selection.tier.id)))
        throw new Error('El sector no está disponible en el catálogo del servidor.');
      const current=await coreRequest<Hold>('/reservations/hold',{
        eventId:selection.line.eventId,sectorId:selection.line.tierId,quantity:selection.line.qty
      },token,next.holdKey);
      setNow(Date.now());
      setHold(current);
    } catch (failure) {
      if (failure instanceof CoreError && failure.code==='UNAUTHORIZED') {
        sessionStorage.removeItem(sessionKey);sessionStorage.removeItem(attemptKey);setAttempt(null);
      }
      setError(failure instanceof Error?failure.message:'No se pudo reservar.');
    } finally {guard.current=false;setBusy(false);}
  }
  async function pay(event:FormEvent) {
    event.preventDefault();
    if (!eligible || !activeAttempt || !hold || !holder.trim() || guard.current) return;
    guard.current=true;setBusy(true);setError('');
    try {
      const token=sessionStorage.getItem(sessionKey);
      if (!token) throw new Error('Vuelve a iniciar la sesión.');
      const next={...activeAttempt,method:activeAttempt.method??method};
      sessionStorage.setItem(attemptKey,JSON.stringify(next));setAttempt(next);
      const result=await coreRequest<Result>('/payments/demo',{reservationId:hold.id,method:next.method},token,next.paymentKey);
      const item=selection.event;
      for (const ticket of result.tickets) {
        addDemoTicket({ticketId:ticket.id,eventId:item.id,eventSlug:item.slug,eventTitle:item.title,artist:item.artist,
          city:item.city,venue:item.venue,dateFormatted:formatLongDate(item.startsAt)+' · '+formatTime(item.startsAt),
          startsAt:item.startsAt,image:item.image,doorsTime:item.doors,zoneName:selection.tier.name,seatOrAccess:'Entrada académica',
          holderName:holder.trim(),pricePaid:hold.unitCents/100,status:'ACTIVA_DEMO',pulseHash:ticket.id,demoToken:ticket.token,
          orderId:result.order.id,createdAt:new Date().toISOString()});
      }
      removeFromCart(item.id,selection.tier.id);
      sessionStorage.removeItem(attemptKey);
      setOrder(result);
    } catch(failure) {setError(failure instanceof Error?failure.message:'No se pudo confirmar.');}
    finally {guard.current=false;setBusy(false);}
  }
  const remaining=hold?Math.min(600,Math.max(0,Math.ceil((Date.parse(hold.expiresAt)-now)/1000))):0;
  const expired=hold?.status==='EXPIRED' || (hold?.status==='PENDING_PAYMENT' && remaining===0);
  return <div className="commerce-page checkout">
    <div className="commerce-heading"><span className="eyebrow">AFORO / COMPRA ACADÉMICA</span>
      <h1>{order?'Nos vemos en la música.':'Estás a un paso de vivirlo.'}</h1>
      <p>Inventario académico en API Core. Pago simulado, sin cobros ni venta oficial.</p></div>
    {error&&<p role="alert" className="commerce-alert">{error}</p>}
    {order?<><p>Pedido {order.order.id} · {order.tickets.length} entradas · {formatPrice(order.order.totalCents/100)}</p>
      <button className="btn btn--accent" onClick={()=>setTicketsOpen(true)}>Abrir Mis entradas</button></>:
    !eligible?<><p>{eventsState.status==='loading'?'Cargando selección…':'Para la compra integrada, elige un sector con hasta cuatro entradas.'}</p>
      <button className="btn btn--accent" onClick={()=>setCartOpen(true)}>Revisar carrito</button></>:
    <div className="checkout-grid"><div className="checkout-form">
      {!hold || !activeAttempt?<button className="btn btn--accent" disabled={busy} onClick={()=>void reserve()}>{activeAttempt?'Recuperar reserva':'Iniciar reserva'}</button>:
      expired?<><p>La reserva venció. Los cupos se liberan en el servidor.</p>
        <button className="btn btn--accent" onClick={()=>{sessionStorage.removeItem(attemptKey);setAttempt(null);setHold(null);}}>Volver a reservar</button></>:
      <form onSubmit={pay}><fieldset disabled={busy}><legend>Pago de demostración</legend>
        <div className="form-grid"><label>Titular ficticio<input required maxLength={100} value={holder} onChange={e=>setHolder(e.target.value)}/></label>
        <label>Método simulado<select disabled={Boolean(activeAttempt.method)} value={method} onChange={e=>setMethod(e.target.value)}>
          <option value="card">Tarjeta</option><option value="yape">Yape</option><option value="plin">Plin</option>
        </select></label></div></fieldset><button className="btn btn--accent" disabled={busy}>Confirmar pago simulado</button></form>}
    </div><aside className="purchase-summary"><Photo image={selection.event.image}/><PhotoCredit image={selection.event.image}/><h2>{selection.event.artist}</h2>
      <p>{selection.line.qty} × {publicLabel(selection.tier.name)}</p>
      <strong>{formatPrice(selection.line.qty*(hold?hold.unitCents/100:selection.tier.price))}</strong>
      {hold?.status==='PENDING_PAYMENT' && <p className="reservation-clock">Sesión temporal · {remaining} s</p>}
    </aside></div>}
  </div>;
}
