import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseStoredTickets } from '../store';
import { matchRoute } from '../../router';
import { DemoCommerce } from './demo';
import { MemoryStorage } from './persistence';
import { EVENTS } from '../../data/events';
import { INITIAL_DEMO_TICKETS } from '../../data/editorial';
test('F4: billetera vaciada persiste vacía; datos corruptos no rompen consulta histórica',()=>{
 assert.deepEqual(parseStoredTickets([]),[]);assert.deepEqual(parseStoredTickets([{},null,'bad']),[]);
 assert.deepEqual(parseStoredTickets(INITIAL_DEMO_TICKETS),INITIAL_DEMO_TICKETS);
});
test('F4: rutas dedicadas de compra y recibo, sin endpoints de servidor ficticios',()=>{
 assert.equal(matchRoute('/checkout').name,'checkout');assert.deepEqual(matchRoute('/compra/AFR-ORDER-test'),{name:'confirmation',orderId:'AFR-ORDER-test'});
 assert.equal(matchRoute('/compra/../../bad').name,'notfound');
});
test('F4: varios eventos y sectores conservan cantidades, importes y titulares por unidad',()=>{
 let n=0;const storage=new MemoryStorage(),service=new DemoCommerce(storage,()=>`id-${++n}`);
 const lines=[{eventId:EVENTS[0]!.id,tierId:'general',qty:2},{eventId:EVENTS[0]!.id,tierId:'preferente',qty:1},{eventId:EVENTS[1]!.id,tierId:'general',qty:1}];
 service.begin(lines,EVENTS,1000);service.startPayment(lines,EVENTS,'plin','approved',['A','B','C','D'],1001);
 const order=service.finishPayment(lines,EVENTS,4000)!;
 assert.equal(order.tickets.length,4);assert.equal(order.totalCents,order.tickets.reduce((n,t)=>n+Math.round(t.pricePaid*100),0));
 service.markSettled(order.id);const recovered=new DemoCommerce(storage);assert.equal(recovered.getOrder(order.id)!.settled,true);
 assert.deepEqual(recovered.getOrder(order.id)!.tickets,order.tickets);
});
test('F4: reconciliación prepara consumo una sola vez y conserva nuevas selecciones',()=>{
 let n=0;const storage=new MemoryStorage(),service=new DemoCommerce(storage,()=>`id-${++n}`);
 const lines=[{eventId:EVENTS[0]!.id,tierId:'general',qty:1}];
 service.begin(lines,EVENTS,1000);service.startPayment(lines,EVENTS,'card','approved',['A'],1001);
 const order=service.finishPayment(lines,EVENTS,4000)!;
 const extra=[...lines,{eventId:EVENTS[1]!.id,tierId:'general',qty:2}];
 const prepared=service.prepareSettlement(order.id,extra);assert.deepEqual(prepared.after,[extra[1]]);
 const recovered=new DemoCommerce(storage);assert.deepEqual(recovered.prepareSettlement(order.id,prepared.after),prepared);
});
