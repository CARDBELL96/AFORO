import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EVENTS } from '../../data/events';
import { DemoCommerce, snapshotCart, fingerprint, consumePurchased } from './demo';
import { MemoryStorage } from './persistence';
import { walletSection, mergeTickets } from './wallet';
import { INITIAL_DEMO_TICKETS } from '../../data/editorial';

const lines = [{eventId: EVENTS[0]!.id, tierId:'general', qty:2}];
const start = 1000000;
function setup(ttl=600000) { const storage=new MemoryStorage(); let n=0; return {storage, service:new DemoCommerce(storage,()=>`unique-${++n}`,ttl)}; }
test('F4: carrito calcula céntimos exactos, valida cantidades y conserva instantáneas',()=>{
 const snapshot=snapshotCart(lines,EVENTS); assert.equal(snapshot[0]!.unitPriceCents,18000);
 assert.equal(snapshot[0]!.qty* snapshot[0]!.unitPriceCents,36000);
 assert.throws(()=>snapshotCart([{...lines[0]!,qty:Infinity}],EVENTS));
 assert.throws(()=>snapshotCart([lines[0]!,lines[0]!],EVENTS));
 assert.throws(()=>snapshotCart([{...lines[0]!,tierId:'missing'}],EVENTS));
 assert.equal(fingerprint(snapshot),fingerprint([...snapshot].reverse()));
});
test('F4: iniciar formalmente sesión y recuperarla no reinicia TTL absoluto',()=>{
 const {service,storage}=setup(); assert.equal(service.read().session,null);
 const s=service.begin(lines,EVENTS,start); assert.equal(s.expiresAt,start+600000);
 const recovered=new DemoCommerce(storage); assert.equal(recovered.begin(lines,EVENTS,start+10000).id,s.id);
 assert.equal(recovered.read().session!.expiresAt,s.expiresAt);
 assert.equal(recovered.inspect(lines,EVENTS,s.expiresAt).session!.status,'expired');
 assert.equal(recovered.begin(lines,EVENTS,s.expiresAt+1).id,s.id);
});
test('F4: cambio de selección invalida la sesión; reinicio requiere acción explícita',()=>{
 const {service}=setup(); const s=service.begin(lines,EVENTS,start);
 const changed=[{...lines[0]!,qty:3}]; assert.equal(service.inspect(changed,EVENTS,start+1).session!.status,'invalidated');
 assert.throws(()=>service.startPayment(lines,EVENTS,'card','approved',['A','B'],start+2));
 assert.notEqual(service.begin(changed,EVENTS,start+3,true).id,s.id);
});
test('F4: pendiente y rechazo no emiten; reintento aprobado emite una unidad por boleto',()=>{
 const {service}=setup(); service.begin(lines,EVENTS,start);
 service.startPayment(lines,EVENTS,'yape','pending',['A','B'],start+1);
 assert.equal(service.finishPayment(lines,EVENTS,start+2000),null); assert.equal(service.read().orders.length,0);
 service.startPayment(lines,EVENTS,'plin','rejected',['A','B'],start+2001);
 assert.equal(service.finishPayment(lines,EVENTS,start+4000),null); assert.equal(service.read().attempt!.status,'rejected');
 service.startPayment(lines,EVENTS,'card','approved',['A','B'],start+4001);
 const order=service.finishPayment(lines,EVENTS,start+6000)!;
 assert.equal(order.totalCents,36000); assert.equal(order.tickets.length,2);
 assert.equal(new Set(order.tickets.map(t=>t.ticketId)).size,2);
 assert.deepEqual(order.tickets.map(t=>t.pricePaid),[180,180]); assert.deepEqual(order.tickets.map(t=>t.holderName),['A','B']);
});
test('F4: doble clic, recarga y repetición de confirmación generan un solo pedido',()=>{
 const {service,storage}=setup(); service.begin(lines,EVENTS,start);
 const a=service.startPayment(lines,EVENTS,'card','approved',['A','B'],start+1);
 const b=service.startPayment(lines,EVENTS,'card','approved',['A','B'],start+2); assert.equal(a.id,b.id);
 assert.throws(()=>service.finishPayment(lines,EVENTS,start+3));
 const recovered=new DemoCommerce(storage); assert.equal(recovered.read().orders.length,0);
 const order=recovered.finishPayment(lines,EVENTS,start+3000)!;
 assert.equal(recovered.finishPayment([],EVENTS,start+4000)!.id,order.id);
 assert.equal(recovered.read().orders.length,1);
});
test('F4: expiración durante procesamiento domina aprobación y no emite',()=>{
 const {service}=setup(1000); service.begin(lines,EVENTS,start);
 service.startPayment(lines,EVENTS,'card','approved',['A','B'],start+1);
 assert.throws(()=>service.finishPayment(lines,EVENTS,start+2000)); assert.equal(service.read().orders.length,0);
 assert.equal(service.read().attempt!.status,'expired');
});
test('F4: consumo conserva líneas y cantidades ajenas a la compra',()=>{
 const purchased=snapshotCart(lines,EVENTS);
 const cart=[{...lines[0]!,qty:3},{eventId:EVENTS[1]!.id,tierId:'general',qty:1}];
 const left=consumePurchased(cart,purchased); assert.equal(left[0]!.qty,1); assert.equal(left[1]!.eventId,EVENTS[1]!.id);
});
test('F4: historial no reasigna artista, fecha ni importes y merge no duplica',()=>{
 const old={...INITIAL_DEMO_TICKETS[0]!,eventSlug:'evento-antiguo',artist:'ARTISTA HISTÓRICO',pricePaid:99};
 assert.equal(walletSection(old,EVENTS,Date.now()),'history');
 assert.equal(walletSection({...old,status:'USADA_DEMO'},EVENTS,start),'history');
 const merged=mergeTickets([old],[old]); assert.equal(merged.length,1); assert.equal(merged[0]!.pricePaid,99); assert.equal(merged[0]!.artist,'ARTISTA HISTÓRICO');
});
test('F4: almacenamiento corrupto no emite ni inventa pedidos; error al guardar se comunica',()=>{
 const {service,storage}=setup(); storage.setItem('aforo.commerce.v1','{bad'); assert.equal(service.read().orders.length,0);
 const broken=new DemoCommerce({getItem:()=>null,setItem:()=>{throw new Error('quota')}});
 assert.throws(()=>broken.begin(lines,EVENTS,start),/guardar/);
});
