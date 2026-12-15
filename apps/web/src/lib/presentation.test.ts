import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publicLabel,ticketReference } from './presentation';
import { groupTickets } from './commerce/wallet-presentation';
import { INITIAL_DEMO_TICKETS } from '../data/editorial';
test('F4.1: etiquetas públicas limpias sin cambiar identificadores o datos originales',()=>{
 assert.equal(publicLabel('General DEMO'),'General');assert.equal(publicLabel('Próxima experiencia · DEMO'),'Próxima experiencia');
 assert.equal(publicLabel('Escenario DEMO — Lima'),'Escenario referencial — Lima');assert.equal(publicLabel('ACTIVA_DEMO'),'ACTIVA_DEMO');
 assert.equal(ticketReference('AFR-TK-12345678-1234-1234-1234-abcdef123456'),'Entrada · EF123456');
});
test('F4.1: agrupar por concierto conserva selección individual y separa fechas históricas',()=>{
 const first=INITIAL_DEMO_TICKETS[0]!,next={...first,ticketId:'another',zoneName:'Preferente DEMO',holderName:'Otro titular'};
 const old={...first,ticketId:'old',dateFormatted:'Fecha histórica'};
 const tickets=Object.freeze([first,next,old]),before=JSON.stringify(tickets),groups=groupTickets(tickets);
 assert.equal(groups.length,2);assert.equal(groups[0]!.tickets.length,2);assert.equal(groups[0]!.tickets[1]!.ticketId,'another');
 assert.equal(JSON.stringify(tickets),before);assert.strictEqual(groups[0]!.tickets[0],first);
});
