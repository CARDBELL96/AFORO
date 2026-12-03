import type { AforoEvent } from '../../data/events';
import { MAX_PER_TIER, resolveLines, type CartLine } from '../cart';
import { dayParts, formatTime } from '../format';
import type { CheckoutSession, DemoOrder, DemoCommercePort, PaymentMethod, PaymentScenario, PurchaseLine, StoragePort, WalletTicket } from './contracts';
import { browserStorage, readCommerce, writeCommerce } from './persistence';

export const CHECKOUT_TTL_MS=600000;
export function snapshotCart(lines:readonly CartLine[],events:readonly AforoEvent[]):PurchaseLine[] {
  const keys=new Set<string>();
  for(const l of lines) {
    const key=`${l.eventId}:${l.tierId}`;
    if(keys.has(key)||!Number.isInteger(l.qty)||l.qty<1||l.qty>MAX_PER_TIER) throw new Error('Revisa las cantidades de tu carrito.');
    keys.add(key);
  }
  const resolved=resolveLines(lines,events);
  if(!lines.length || resolved.length!==lines.length) throw new Error('Hay entradas que ya no están disponibles. Revisa tu carrito.');
  return resolved.map(({line,event,tier})=>({...line,eventSlug:event.slug,eventTitle:event.title,artist:event.artist,city:event.city,venue:event.venue,startsAt:event.startsAt,doors:event.doors,tierName:tier.name,unitPriceCents:Math.round(tier.price*100),image:structuredClone(event.image)}));
}
export function fingerprint(lines:PurchaseLine[]) {
  return JSON.stringify(lines.map(l=>[l.eventId,l.tierId,l.qty,l.unitPriceCents]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));
}
export function cartSignature(lines:readonly CartLine[]) {
  return JSON.stringify(lines.map(l=>[l.eventId,l.tierId,l.qty]).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))));
}
export function consumePurchased(lines:CartLine[],purchased:PurchaseLine[]) {
  return lines.map(line=>({...line,qty:Math.max(0,line.qty-(purchased.find(p=>p.eventId===line.eventId&&p.tierId===line.tierId)?.qty??0))})).filter(l=>l.qty>0);
}
export class DemoCommerce implements DemoCommercePort {
  constructor(private storage:StoragePort=browserStorage(), private id:()=>string=()=>crypto.randomUUID(), private ttl=CHECKOUT_TTL_MS) {}
  read() {return readCommerce(this.storage);}
  begin(lines:CartLine[],events:AforoEvent[],now:number,restart=false):CheckoutSession {
    const doc=this.read(); const items=snapshotCart(lines,events),key=fingerprint(items);
    if(doc.session && !restart) return doc.session;
    if(doc.session?.status==='active' && doc.session.expiresAt>now && doc.session.fingerprint===key && !doc.orders.some(o=>o.sessionId===doc.session!.id)) return doc.session;
    const session:CheckoutSession={id:this.id(),fingerprint:key,createdAt:now,expiresAt:now+this.ttl,status:'active',lines:items};
    writeCommerce(this.storage,{...doc,session,attempt:null}); return session;
  }
  inspect(lines:CartLine[],events:AforoEvent[],now:number) {
    const doc=this.read(),s=doc.session;
    if(!s || s.status!=='active' || doc.orders.some(o=>o.sessionId===s.id)) return doc;
    let matches=false; try {matches=fingerprint(snapshotCart(lines,events))===s.fingerprint;}catch{/* selección inválida */}
    if(now>=s.expiresAt || !matches) {
      s.status=now>=s.expiresAt?'expired':'invalidated';
      if(doc.attempt) doc.attempt.status='expired';
      writeCommerce(this.storage,doc);
    }
    return doc;
  }
  private active(lines:CartLine[],events:AforoEvent[],now:number) {
    const doc=this.inspect(lines,events,now);
    if(!doc.session || doc.session.status!=='active') throw new Error('La sesión de compra terminó o cambió tu selección. Regresa al carrito.');
    return doc;
  }
  startPayment(lines:CartLine[],events:AforoEvent[],method:PaymentMethod,scenario:PaymentScenario,attendees:string[],now:number) {
    const doc=this.active(lines,events,now),s=doc.session!;
    if(doc.attempt?.status==='processing' || doc.attempt?.status==='approved') return doc.attempt;
    const count=s.lines.reduce((n,l)=>n+l.qty,0);
    if(attendees.length!==count || attendees.some(n=>!n.trim()||n.length>100)) throw new Error('Completa los nombres ficticios de todos los asistentes.');
    doc.attempt={id:this.id(),sessionId:s.id,method,scenario,status:scenario==='pending'?'pending':'processing',readyAt:now+1200,attendees:attendees.map(n=>n.trim())};
    if(scenario==='expired') {s.status='expired';doc.attempt.status='expired';s.expiresAt=now;}
    writeCommerce(this.storage,doc); return doc.attempt;
  }
  finishPayment(lines:CartLine[],events:AforoEvent[],now:number):DemoOrder|null {
    const existing=this.read(); const old=existing.orders.find(o=>o.sessionId===existing.session?.id);
    if(old) return old;
    const doc=this.active(lines,events,now),s=doc.session!,a=doc.attempt;
    if(!a || a.sessionId!==s.id || a.status!=='processing') return null;
    if(now<a.readyAt) throw new Error('La simulación todavía se está procesando.');
    if(a.scenario!=='approved') {a.status='rejected';writeCommerce(this.storage,doc);return null;}
    const orderId=`AFR-ORDER-${this.id()}`; let attendee=0;
    const tickets:WalletTicket[]=s.lines.flatMap(line=>Array.from({length:line.qty},()=>{
      const dp=dayParts(line.startsAt),ticketId=`AFR-TK-${this.id()}`;
      return {ticketId,orderId,eventId:line.eventId,eventSlug:line.eventSlug,eventTitle:line.eventTitle,artist:line.artist,city:line.city,venue:line.venue,
        startsAt:line.startsAt,dateFormatted:`${dp.weekday} ${dp.day} ${dp.month} · ${formatTime(line.startsAt)}`,doorsTime:line.doors,zoneName:line.tierName,
        seatOrAccess:'Una entrada · Acceso simulado',holderName:a.attendees[attendee++]!,pricePaid:line.unitPriceCents/100,status:'ACTIVA_DEMO' as const,
        pulseHash:`AFORO-DEMO-${this.id()}`,demoToken:`AFORO-DEMO-${this.id()}`,createdAt:new Date(now).toISOString(),image:structuredClone(line.image)};
    }));
    const order:DemoOrder={id:orderId,sessionId:s.id,fingerprint:s.fingerprint,createdAt:now,lines:s.lines,totalCents:s.lines.reduce((n,l)=>n+l.unitPriceCents*l.qty,0),tickets,settled:false};
    a.status='approved';doc.orders.unshift(order);writeCommerce(this.storage,doc);return order;
  }
  markSettled(id:string) {
    const doc=this.read(),order=doc.orders.find(o=>o.id===id);
    if(order&&!order.settled){order.settled=true;writeCommerce(this.storage,doc);}
  }
  prepareSettlement(id:string,lines:CartLine[]) {
    const doc=this.read(),order=doc.orders.find(o=>o.id===id);
    if(!order)throw new Error('No se encontró el pedido DEMO guardado.');
    if(!order.settlement){order.settlement={beforeSignature:cartSignature(lines),after:consumePurchased(lines,order.lines)};writeCommerce(this.storage,doc);}
    return order.settlement;
  }
  getOrder(id:string) {return this.read().orders.find(o=>o.id===id);}
}
export const demoCommerce:DemoCommercePort=new DemoCommerce();
