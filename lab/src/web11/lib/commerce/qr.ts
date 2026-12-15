import qrcode from 'qrcode-generator';
import type { WalletTicket } from './contracts.ts';
import { ticketToken } from './wallet.ts';

export function qrGeometry(token:string) {
  const qr=qrcode(0,'M'); qr.addData(token,'Byte'); qr.make();
  const count=qr.getModuleCount(),size=count+8;
  let path='';
  for(let y=0;y<count;y++) for(let x=0;x<count;x++) if(qr.isDark(y,x)) path+=`M${x+4},${y+4}h1v1h-1z`;
  return {size,path,dark:(x:number,y:number)=>x>=4&&y>=4&&x<count+4&&y<count+4&&qr.isDark(y-4,x-4)};
}
export function escapeXml(value:string) {return value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]!));}
export function ticketSvg(ticket:WalletTicket,imageData='') {
  const {size,path}=qrGeometry(ticketToken(ticket));
  const rows=[ticket.eventTitle,`${ticket.city} · ${ticket.venue}`,ticket.dateFormatted,`Sector: ${ticket.zoneName}`,`Titular: ${ticket.holderName}`,`Entrada: ${ticket.ticketId}`,`Importe DEMO: S/ ${ticket.pricePaid.toFixed(2)}`,`Estado: ${ticket.status==='USADA_DEMO'?'Utilizada':'Demostración local'}`];
  const photo=ticket.image?.photography,credit=photo?.credit;
  const textRows=rows.flatMap(row=>row.match(/.{1,76}/g)??['']);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1200" viewBox="0 0 800 1200"><metadata>${escapeXml(credit?`${credit.source} | ${credit.licenseUrl} | ${credit.changes} | ${photo!.kind==='environment'?'Foto ambiental; no representa al artista':'Foto de archivo'}`:'AFORO DEMO')}</metadata><rect width="800" height="1200" rx="24" fill="#F4F0E8"/><rect width="800" height="300" fill="#101114"/>${imageData?`<image href="${escapeXml(imageData)}" width="800" height="300" preserveAspectRatio="xMidYMid slice"/>`:''}<rect y="230" width="800" height="70" fill="#101114"/><text x="40" y="275" font-family="sans-serif" font-size="32" font-weight="bold" fill="#D8F36A">AFORO / WALLET · DEMO</text>${textRows.map((row,i)=>`<text x="40" y="${340+i*32}" font-family="sans-serif" font-size="${i===0?22:17}" fill="#101114">${escapeXml(row)}</text>`).join('')}<path d="M20 640H780" stroke="#101114" stroke-dasharray="8 8"/><svg x="225" y="670" width="350" height="350" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="white"/><path d="${path}" fill="black"/></svg><text x="40" y="1070" font-family="sans-serif" font-size="18">Simulación académica · Sin venta oficial ni validez de ingreso.</text><text x="40" y="1110" font-family="sans-serif" font-size="12">${escapeXml(credit?`Fotografía: ${credit.author} · ${credit.license}`:'Fotografía no incluida')}</text>${credit?`<a href="${escapeXml(credit.details)}"><text x="40" y="1140" font-family="sans-serif" font-size="12">Fuente y licencia de la fotografía</text></a>`:''}</svg>`;
}
