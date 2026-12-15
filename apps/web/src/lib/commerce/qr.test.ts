import { test } from 'node:test';
import assert from 'node:assert/strict';
import jsQR from 'jsqr';
import { qrGeometry, ticketSvg } from './qr';
import { ticketToken } from './wallet';
import { INITIAL_DEMO_TICKETS } from '../../data/editorial';

test('F4: QR nuevo y heredado se decodifican a token opaco, sin información personal',()=>{
 for(const ticket of [INITIAL_DEMO_TICKETS[0]!,{...INITIAL_DEMO_TICKETS[1]!,demoToken:'AFORO-DEMO-75eb1dd4-aa74-4c49-aa42-8fc2a87794df'}]) {
  const token=ticketToken(ticket),qr=qrGeometry(token),scale=8,width=qr.size*scale,rgba=new Uint8ClampedArray(width*width*4);
  for(let y=0;y<width;y++)for(let x=0;x<width;x++){const c=qr.dark(Math.floor(x/scale),Math.floor(y/scale))?0:255; const i=(y*width+x)*4;rgba[i]=rgba[i+1]=rgba[i+2]=c;rgba[i+3]=255;}
  assert.equal(jsQR(rgba,width,width)?.data,token); assert.ok(!token.includes(ticket.holderName)); assert.ok(!token.includes(ticket.city));
 }
});
test('F4: descarga SVG escapa texto y contiene QR sin scripts ni datos de contacto',()=>{
 const ticket={...INITIAL_DEMO_TICKETS[0]!,holderName:'<script>alert("x")</script>'};
 const svg=ticketSvg(ticket); assert.ok(svg.includes('&lt;script&gt;'));assert.ok(!svg.includes('<script>'));assert.ok(svg.includes('Sin venta oficial'));assert.ok(svg.includes('shape-rendering="crispEdges"'));
});
