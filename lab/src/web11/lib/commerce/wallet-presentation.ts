import type { WalletTicket } from './contracts';
export interface TicketGroup {key:string;ticket:WalletTicket;tickets:WalletTicket[];}
/** No mezcla distintas fechas/recintos ni reasigna pases históricos con IDs reutilizados. */
export function groupTickets(tickets:readonly WalletTicket[]):TicketGroup[] {
  const groups=new Map<string,TicketGroup>();
  for(const ticket of tickets) {
    const key=JSON.stringify([ticket.eventId,ticket.eventSlug,ticket.eventTitle,ticket.startsAt??ticket.dateFormatted,ticket.venue]);
    const group=groups.get(key);
    if(group)group.tickets.push(ticket);else groups.set(key,{key,ticket,tickets:[ticket]});
  }
  return [...groups.values()];
}
