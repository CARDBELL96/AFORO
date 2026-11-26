import type { AforoEvent } from '../../data/events';
import type { DemoUserTicket } from '../../data/editorial';
import type { WalletTicket } from './contracts';

export function mergeTickets(existing:DemoUserTicket[], incoming:WalletTicket[]):WalletTicket[] {
  const ids=new Set(existing.map(t=>t.ticketId));
  return [...incoming.filter(t=>!ids.has(t.ticketId)),...existing];
}
export function ticketEvent(ticket:DemoUserTicket,events:readonly AforoEvent[]) {
  return events.find(e=>e.id===ticket.eventId && e.slug===ticket.eventSlug);
}
export function walletSection(ticket:WalletTicket,events:readonly AforoEvent[],now:number):'upcoming'|'history' {
  if(!ticketEvent(ticket,events) || !ticket.startsAt || ticket.status==='USADA_DEMO') return 'history';
  return Date.parse(ticket.startsAt)>now?'upcoming':'history';
}
export function ticketState(ticket:WalletTicket,events:readonly AforoEvent[],now:number) {
  if(!ticketEvent(ticket,events)) return 'Pase histórico';
  if(ticket.status==='USADA_DEMO') return 'Utilizada · DEMO';
  if(!ticket.startsAt) return 'Archivo de demostración';
  return Date.parse(ticket.startsAt)<=now?'Fecha pasada · DEMO':'Próxima experiencia · DEMO';
}
/** FNV-1a deriva un identificador opaco estable para pases heredados, sin incluir sus datos en el QR. */
export function ticketToken(ticket:WalletTicket):string {
  if(ticket.demoToken) return ticket.demoToken;
  let hash=2166136261;
  for(const char of ticket.ticketId) hash=Math.imul(hash^char.charCodeAt(0),16777619);
  return `AFORO-DEMO-ARCHIVE-${(hash>>>0).toString(16).padStart(8,'0')}`;
}
