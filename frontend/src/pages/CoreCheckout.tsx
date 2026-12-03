import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useStore } from '../lib/store';
import { resolveLines } from '../lib/cart';
import { formatPrice,formatLongDate,formatTime } from '../lib/format';
import { publicLabel } from '../lib/presentation';
import { coreRequest, CoreError, identityEnabled } from '../lib/commerce/core-client';
import { useSession } from '../lib/identity/session';
import { confirmSelection } from '../lib/commerce/selection';
import { Photo, PhotoCredit } from '../components/Photo';

interface Hold {id:string;unitCents:number;expiresAt:string;status:string;}
interface Result {order:{id:string;totalCents:number};tickets:{id:string;token:string}[];}
interface LocalAttempt {selection:string;holdKey:string;paymentKey:string;method?:string;expectedUnitCents?:number;}
const sessionKey='aforo.core.session';
const attemptKey='aforo.core.checkout';
function loadAttempt():LocalAttempt|null {
  try {return JSON.parse(sessionStorage.getItem(attemptKey)??'null');} catch {return null;}
}
export function CoreCheckout() {
  const auth=useSession();
  const prompted=useRef(false);
  const blocked=identityEnabled && !auth.profile?.verified;
  const {requireAccount}=auth;
  useEffect(()=>{
    if (blocked && !auth.loading && !prompted.current) {
      prompted.current=true;
      requireAccount(undefined,true,'registro');
    }
    if (!blocked) prompted.current=false;
  },[blocked,auth.loading,requireAccount]);
  if (blocked) return <div className="commerce-page checkout">
    <div className="commerce-heading"><h1>Continúa con tu compra.</h1></div>
    {auth.loading?<p role="status">Comprobando sesión…</p>:<button className="btn btn--accent"
      onClick={()=>requireAccount(undefined,true)}>Acceder a mi cuenta</button>}
  </div>;
  return <CheckoutSession key={auth.profile?.id??'demo'} />;
}

function CheckoutSession() {
  const auth=useSession();
  const {lines,events,eventsState,setCartOpen,removeFromCart,addDemoTicket,setTicketsOpen,checkoutIntent,clearCheckoutIntent,cartUnitCents}=useStore();
  const selection=resolveLines(lines,events)[0];
  const eligible=lines.length===1 && selection && selection.line.qty<=4;
  const fingerprint=eligible?JSON.stringify(identityEnabled?[auth.profile?.id??null,selection.line]:selection.line):'';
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
  async function reserve(acceptedPrice?:number) {
    if (!eligible || guard.current) return;
    guard.current=true;setBusy(true);setError('');
    try {
      let token=identityEnabled?null:sessionStorage.getItem(sessionKey);
      if (!identityEnabled && !token) {
        token=(await coreRequest<{token:string}>('/identity/demo-session',{role:'FAN'})).token;
        sessionStorage.setItem(sessionKey,token);
      }
      const existing=activeAttempt;
      const checked=existing?existing.expectedUnitCents:acceptedPrice??(identityEnabled
        ? await confirmSelection({line:selection.line,unitCents:cartUnitCents(selection.line,Math.round(selection.tier.price*100))}) : undefined);
      if (checked===null) return;
      const next=existing??{selection:fingerprint,holdKey:crypto.randomUUID(),paymentKey:crypto.randomUUID(),expectedUnitCents:checked};
      sessionStorage.setItem(attemptKey,JSON.stringify(next));
      setAttempt(next);
      if (next.method) setMethod(next.method);
      const current=await coreRequest<Hold>('/reservations/hold',{
        eventId:selection.line.eventId,sectorId:selection.line.tierId,quantity:selection.line.qty,expectedUnitCents:next.expectedUnitCents
      },token??undefined,next.holdKey);
      setNow(Date.now());
      setHold(current);
    } catch (failure) {
      if (failure instanceof CoreError && failure.code==='UNAUTHORIZED') {
        if (identityEnabled) auth.setProfile(null);
        else {
          sessionStorage.removeItem(sessionKey);sessionStorage.removeItem(attemptKey);setAttempt(null);
        }
      }
      if (failure instanceof CoreError && ['PRICE_CHANGED','QUOTA_EXCEEDED','SECTOR_CAPACITY_EXCEEDED','NOT_FOUND'].includes(failure.code)) {
        sessionStorage.removeItem(attemptKey);setAttempt(null);setHold(null);
      }
      setError(failure instanceof Error?failure.message:'No se pudo reservar.');
    } finally {guard.current=false;setBusy(false);}
  }
  useEffect(()=>{
    if (!checkoutIntent || eventsState.status!=='ready') return;
    clearCheckoutIntent();
    if (eligible && checkoutIntent.line.eventId===selection.line.eventId &&
      checkoutIntent.line.tierId===selection.line.tierId && checkoutIntent.line.qty===selection.line.qty)
      void reserve(checkoutIntent.unitCents);
    else setError('Tu carrito cambió antes de reservar. Revisa la selección.');
  },[checkoutIntent,eventsState.status,eligible]);

  async function pay(event:FormEvent) {
    event.preventDefault();
    const attendee=identityEnabled?auth.profile?.name:holder.trim();
    if (!eligible || !activeAttempt || !hold || !attendee || guard.current) return;
    if (!auth.requireAccount(undefined,true)) return;
    guard.current=true;setBusy(true);setError('');
    try {
      const token=identityEnabled?undefined:sessionStorage.getItem(sessionKey)??undefined;
      if (!identityEnabled&&!token) throw new Error('Vuelve a iniciar la sesión.');
      const next={...activeAttempt,method:activeAttempt.method??method};
      sessionStorage.setItem(attemptKey,JSON.stringify(next));setAttempt(next);
      const result=await coreRequest<Result>('/payments/demo',{reservationId:hold.id,method:next.method},token,next.paymentKey);
      const item=selection.event;
      for (const ticket of result.tickets) {
        if (identityEnabled) break;
        addDemoTicket({ticketId:ticket.id,eventId:item.id,eventSlug:item.slug,eventTitle:item.title,artist:item.artist,
          city:item.city,venue:item.venue,dateFormatted:formatLongDate(item.startsAt)+' · '+formatTime(item.startsAt),
          startsAt:item.startsAt,image:item.image,doorsTime:item.doors,zoneName:selection.tier.name,seatOrAccess:'Entrada académica',
          holderName:attendee,pricePaid:hold.unitCents/100,status:'ACTIVA_DEMO',pulseHash:ticket.id,demoToken:ticket.token,
          orderId:result.order.id,createdAt:new Date().toISOString()});
      }
      removeFromCart(item.id,selection.tier.id);
      sessionStorage.removeItem(attemptKey);
      setOrder(result);
    } catch(failure) {
      if (identityEnabled && failure instanceof CoreError && failure.code==='UNAUTHORIZED') auth.setProfile(null);
      setError(failure instanceof Error?failure.message:'No se pudo confirmar.');
    }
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
        <div className="form-grid"><label>Titular ficticio<input required maxLength={100} readOnly={identityEnabled}
          value={identityEnabled?auth.profile?.name??'':holder} onChange={e=>setHolder(e.target.value)}/></label>
        <label>Método simulado<select disabled={Boolean(activeAttempt.method)} value={method} onChange={e=>setMethod(e.target.value)}>
          <option value="card">Tarjeta</option><option value="yape">Yape</option><option value="plin">Plin</option>
        </select></label></div></fieldset><button className="btn btn--accent" disabled={busy}>Confirmar pago simulado</button></form>}
    </div><aside className="purchase-summary"><Photo image={selection.event.image}/><PhotoCredit image={selection.event.image}/><h2>{selection.event.artist}</h2>
      <p>{selection.line.qty} × {publicLabel(selection.tier.name)}</p>
      <strong>{formatPrice(selection.line.qty*((hold?.unitCents??activeAttempt?.expectedUnitCents??cartUnitCents(selection.line,Math.round(selection.tier.price*100)))/100))}</strong>
      {hold?.status==='PENDING_PAYMENT' && <p className="reservation-clock">Sesión temporal · {remaining} s</p>}
    </aside></div>}
  </div>;
}
