import { publicLabel } from '../lib/presentation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, navigate } from '../router';
import { useStore } from '../lib/store';
import { demoCommerce } from '../lib/commerce/demo';
import type { CommerceDocument, PaymentMethod, PaymentScenario, PurchaseLine } from '../lib/commerce/contracts';
import { withCommerceLock, latestCart } from '../lib/commerce/persistence';
import { formatPrice, dateLabel } from '../lib/format';
import { displayTier } from '../lib/venue';
import { Photo, PhotoCredit } from '../components/Photo';

export function PurchaseSummary({lines,total,children}:{lines:PurchaseLine[];total:number;children?:React.ReactNode}) {
  return <aside className="purchase-summary"><span className="eyebrow">TU PRÓXIMA EXPERIENCIA</span><h2>Una noche para recordar.</h2>
    <ul>{lines.map(line=><li key={`${line.eventId}:${line.tierId}`}><Photo image={line.image} mode="poster"/><div><strong>{publicLabel(line.artist)}</strong><span>{dateLabel({startsAt:line.startsAt})} · {line.city}</span><span>{line.qty} × {displayTier(line.tierName)} · {formatPrice(line.unitPriceCents/100)} c/u</span></div><b>{formatPrice(line.qty*line.unitPriceCents/100)}</b></li>)}</ul>
    <div className="purchase-summary__total"><span>Total simulado<small>Sin comisiones ni cargos adicionales</small></span><strong>{formatPrice(total/100)}</strong></div>{children}
    <p className="commerce-disclaimer">Simulación académica · Sin venta oficial, cobro real ni bloqueo de inventario.</p>
  </aside>;
}
export function Checkout() {
  const {lines,events,eventsState,reload,setCartOpen,completeOrder,commerceError}=useStore();
  const [doc,setDoc]=useState<CommerceDocument>(()=>demoCommerce.read());
  const [clock,setClock]=useState(Date.now),[error,setError]=useState(''),[busy,setBusy]=useState(false);
  const [name,setName]=useState(''),[email,setEmail]=useState(''),[phone,setPhone]=useState('');
  const [attendees,setAttendees]=useState<string[]>([]),[method,setMethod]=useState<PaymentMethod>('card'),[scenario,setScenario]=useState<PaymentScenario>('approved');
  const guard=useRef(false),mounted=useRef(true);
  useEffect(()=>{window.scrollTo({top:0,behavior:'instant'});},[]);
  useEffect(()=>{mounted.current=true;const timer=setInterval(()=>setClock(Date.now()),1000);return()=>{mounted.current=false;clearInterval(timer);};},[]);
  const backToCart=(reason:string)=>{navigate(`/eventos?checkout=${reason}`,{replace:true});setCartOpen(true);};
  useEffect(()=>{
    if(eventsState.status!=='ready')return;
    if(!lines.length && !demoCommerce.read().session){setDoc(demoCommerce.read());return;}
    try {
      if(!demoCommerce.read().session) demoCommerce.begin(lines,events,Date.now());
      const current=demoCommerce.inspect(lines,events,Date.now());
      const order=current.orders.find(o=>o.sessionId===current.session?.id);
      if(order){navigate(`/compra/${order.id}`,{replace:true});return;}
      if(current.session?.status!=='active'){backToCart(current.session?.status??'invalidated');return;}
      setDoc(current);
    } catch(e) {setError(e instanceof Error?e.message:'No pudimos iniciar la simulación.');}
  },[lines,events,eventsState.status,clock]);
  const session=doc.session,attempt=doc.attempt;
  const items=session?.lines??[],total=items.reduce((sum,l)=>sum+l.unitPriceCents*l.qty,0);
  const slots=items.flatMap(line=>Array.from({length:line.qty},()=>line));
  const remaining=Math.max(0,Math.ceil(((session?.expiresAt??clock)-clock)/1000));
  const process=async(resume=false)=>{
    if(guard.current)return; guard.current=true;setBusy(true);setError('');
    try {
      if(!resume) {
        const result=await withCommerceLock(()=>demoCommerce.startPayment(latestCart(),events,method,scenario,slots.map((_,i)=>attendees[i]??''),Date.now()));
        setDoc(demoCommerce.read());
        if(result.status==='pending')return;
        if(result.status==='expired'){backToCart('expired');return;}
      }
      const current=demoCommerce.read().attempt;
      await new Promise(resolve=>setTimeout(resolve,Math.max(0,(current?.readyAt??Date.now())-Date.now())));
      if(!mounted.current)return;
      const order=await withCommerceLock(()=>demoCommerce.finishPayment(latestCart(),events,Date.now()));
      setDoc(demoCommerce.read());
      if(order){completeOrder(order);navigate(`/compra/${order.id}`);}
    } catch(e) {setError(e instanceof Error?e.message:'No se pudo completar la simulación.');}
    finally {guard.current=false;if(mounted.current)setBusy(false);}
  };
  const submit=(e:FormEvent)=>{e.preventDefault();const digits=phone.replace(/\D/g,'');if(name.trim().length<2||digits.length<7||digits.length>15){setError('Revisa el nombre y el teléfono ficticios antes de continuar.');return;}void process();};
  if(eventsState.status==='loading') return <div className="commerce-page"><p role="status">Preparando tu experiencia…</p></div>;
  if(eventsState.status==='error') return <div className="commerce-page commerce-empty"><h1>No pudimos preparar tu compra.</h1><p role="alert">Tu selección sigue guardada. Vuelve a cargar el catálogo para continuar.</p><button className="btn btn--accent" onClick={reload}>Reintentar carga</button><Link to="/eventos">Volver a la cartelera</Link></div>;
  if(!lines.length && !busy) return <div className="commerce-page commerce-empty"><span className="eyebrow">AFORO / COMPRA</span><h1>La música te espera.</h1><p>Primero elige tus entradas.</p><Link className="btn btn--accent" to="/eventos">Explorar la cartelera →</Link></div>;
  return <div className="commerce-page checkout"><div className="commerce-heading"><span className="eyebrow">SELECCIÓN / DATOS / CONFIRMACIÓN</span><h1>Estás a un paso<br/>de vivirlo.</h1><p>Completa una compra de demostración. Usa datos ficticios.</p></div>
    <div className="checkout-grid"><form className="checkout-form" onSubmit={submit}>
      <fieldset disabled={busy||attempt?.status==='processing'}><legend><span>01</span> Tus datos</legend><p>No necesitas crear una cuenta para esta simulación.</p><div className="form-grid">
        <label className="form-full">Nombre del comprador<input required maxLength={100} autoComplete="off" value={name} onChange={e=>setName(e.target.value)} placeholder="Valeria Mendoza"/></label>
        <label>Correo de contacto<input required type="email" maxLength={120} autoComplete="off" value={email} onChange={e=>setEmail(e.target.value)} placeholder="valeria@example.com"/></label>
        <label>Teléfono de contacto<input required type="tel" pattern="[+0-9 \(\)\-]{7,20}" maxLength={20} autoComplete="off" value={phone} onChange={e=>setPhone(e.target.value)} placeholder="999 000 000"/></label>
      </div></fieldset>
      <fieldset disabled={busy||attempt?.status==='processing'}><legend><span>02</span> ¿Quiénes van?</legend><div className="attendee-head"><p>Un boleto individual por cada entrada.</p><button type="button" className="link-btn" disabled={!name.trim()} onClick={()=>setAttendees(slots.map(()=>name.trim()))}>Usar nombre del comprador</button></div><div className="attendee-grid">{slots.map((line,i)=><label key={`${line.eventId}:${line.tierId}:${i}`}>Asistente {i+1}<small>{publicLabel(line.artist)} · {displayTier(line.tierName)}</small><input required maxLength={100} value={attendees[i]??''} onChange={e=>setAttendees(prev=>{const next=[...prev];next[i]=e.target.value;return next;})} placeholder="Nombre ficticio"/></label>)}</div></fieldset>
      <fieldset disabled={busy||attempt?.status==='processing'}><legend><span>03</span> Pago de demostración</legend><div className="payment-methods">{([['card','Tarjeta'],['yape','Yape'],['plin','Plin']] as const).map(([value,label])=><label key={value} className={method===value?'is-selected':''}><input type="radio" name="method" value={value} checked={method===value} onChange={()=>setMethod(value)}/><strong>{label}</strong><small>Simulado</small></label>)}</div><p className="commerce-disclaimer">No ingreses datos de tarjeta, claves ni códigos de pago. No se realizará ningún cobro.</p>
      <label className="scenario-label">Escenario de demostración<select aria-label="Escenario de demostración" value={scenario} onChange={e=>setScenario(e.target.value as PaymentScenario)}><option value="approved">Aprobado</option><option value="rejected">Rechazado</option><option value="pending">Pendiente</option><option value="expired">Sesión expirada</option></select></label>
      <label className="consent"><input type="checkbox" required/> Entiendo que es una simulación académica, sin compra ni entrada válida para ingreso.</label></fieldset>
      {(error||commerceError)&&<p className="commerce-alert" role="alert">{error||commerceError}</p>}
      {attempt?.status==='rejected'&&<p className="commerce-alert" role="alert">Pago simulado rechazado. No se emitieron entradas. Elige otro escenario y vuelve a intentarlo.</p>}
      {attempt?.status==='pending'&&<p className="payment-status" role="status">Pago simulado pendiente. No hay entradas emitidas. Puedes elegir otro escenario para continuar.</p>}
      {attempt?.status==='processing'&&<div className="payment-status" role="status"><p>{busy?'Procesando tu pago de demostración…':'La simulación quedó en proceso. Puedes retomarla sin duplicar el pedido.'}</p>{!busy&&<button type="button" className="btn btn--accent" onClick={()=>void process(true)}>Reanudar simulación</button>}</div>}
      <button className="btn btn--accent btn--block checkout-submit" disabled={busy||attempt?.status==='processing'}>{busy?'Procesando…':attempt?.status==='rejected'||attempt?.status==='pending'?'Reintentar simulación →':'Confirmar pago →'}</button>
      <button type="button" className="link-btn" disabled={busy} onClick={()=>setCartOpen(true)}>Volver a mi carrito</button>
    </form><PurchaseSummary lines={items} total={total}><div className="reservation-clock" role="timer" aria-label="Tiempo restante de sesión DEMO"><span>Sesión temporal simulada<small>Disponibilidad no garantizada</small></span><strong>{String(Math.floor(remaining/60)).padStart(2,'0')}:{String(remaining%60).padStart(2,'0')}</strong></div></PurchaseSummary></div>
    {items[0]&&<PhotoCredit image={items[0].image}/>}</div>;
}
