import { publicLabel, ticketReference } from '../lib/presentation';
import { useEffect, useRef, useState } from 'react';
import { Link } from '../router';
import { useStore } from '../lib/store';
import type { WalletTicket } from '../lib/commerce/contracts';
import { walletSection, ticketEvent, ticketState } from '../lib/commerce/wallet';
import { displayTier } from '../lib/venue';
import { Photo } from './Photo';
import { DigitalTicket, TicketQr } from './DigitalTicket';

import { groupTickets } from '../lib/commerce/wallet-presentation';

type View = 'list'|'detail'|'qr'|'delete';
export function TicketsModal() {
  const {ticketsOpen,setTicketsOpen,tickets,removeDemoTicket,events,eventsState,reload,setCartOpen,setSearchOpen,closeQuickEvent,commerceError}=useStore();
  const dialog=useRef<HTMLDialogElement>(null),detail=useRef<HTMLDivElement>(null);
  const [section,setSection]=useState<'upcoming'|'history'>('upcoming'),[query,setQuery]=useState(''),[selectedId,setSelectedId]=useState(''),[view,setView]=useState<View>('list');
  const previousOpen=useRef(false);
  const close=()=>setTicketsOpen(false);
  const filtered=(tickets as WalletTicket[]).filter(ticket=>walletSection(ticket,events,Date.now())===section && `${publicLabel(ticket.artist)} ${publicLabel(ticket.eventTitle)} ${ticket.city} ${ticket.holderName} ${ticket.zoneName} ${ticket.ticketId} ${ticketReference(ticket.ticketId)}`.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>{const x=Date.parse(a.startsAt??a.createdAt)||0,y=Date.parse(b.startsAt??b.createdAt)||0;return section==='upcoming'?x-y:y-x;});
  const groups=groupTickets(filtered);
  const selected=filtered.find(t=>t.ticketId===selectedId)??filtered[0];
  useEffect(()=>{
    const el=dialog.current;if(!el)return;
    if(ticketsOpen){
      if(!previousOpen.current){setView('list');setQuery('');setSection('upcoming');}
      setCartOpen(false);setSearchOpen(false);closeQuickEvent();
      if(!el.open)el.showModal();
    }else if(el.open)el.close();
    previousOpen.current=ticketsOpen;
  },[ticketsOpen,setCartOpen,setSearchOpen,closeQuickEvent]);
  useEffect(()=>{if(!ticketsOpen)return;const prev=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=prev;};},[ticketsOpen]);
  useEffect(()=>{if(view!=='list'&&ticketsOpen)detail.current?.focus();},[view,selectedId,ticketsOpen]);
  const cancel=(e:React.SyntheticEvent)=>{e.preventDefault();if(view==='qr'||view==='delete'){setView('detail');return;}if(view==='detail'&&matchMedia('(max-width:767px)').matches){setView('list');return;}close();};
  return <dialog ref={dialog} className="wallet-dialog" aria-labelledby="wallet-title" onCancel={cancel} onClose={close}>
    <div className="wallet" data-view={view} data-ready={eventsState.status==='ready'}>
      <header className="wallet-header"><div><span className="eyebrow">TUS NOCHES / EN UN SOLO LUGAR</span><h2 id="wallet-title">AFORO <em>Wallet.</em></h2></div><button className="wallet-close" onClick={close} aria-label="Cerrar Mis entradas">Cerrar ×</button></header>
      <p className="wallet-demo">Simulación académica · Sin validez de ingreso.</p>
      <div className="wallet-toolbar"><nav className="wallet-tabs" aria-label="Secciones de entradas"><button aria-pressed={section==='upcoming'} onClick={()=>{setSection('upcoming');setView('list');}}>Próximas <span>{tickets.filter(t=>walletSection(t,events,Date.now())==='upcoming').length}</span></button><button aria-pressed={section==='history'} onClick={()=>{setSection('history');setView('list');}}>Historial <span>{tickets.filter(t=>walletSection(t,events,Date.now())==='history').length}</span></button></nav></div>
      {commerceError&&<p className="commerce-alert" role="alert">{commerceError}</p>}
      {eventsState.status!=='ready'?<p role="status" className="wallet-muted">{eventsState.status==='error'?'No pudimos cargar el catálogo; tus pases siguen guardados. Vuelve a cargarlo para consultar tus entradas.':'Preparando tus entradas…'}{eventsState.status==='error'&&<button className="link-btn" onClick={reload}>Volver a cargar catálogo</button>}</p>:<div className="wallet-layout"><aside className="wallet-sidebar" inert={view==='qr'||view==='delete'}>

        <label className="wallet-search"><span className="sr-only">Buscar en mis entradas</span><input type="search" placeholder="Artista, ciudad o código…" value={query} onChange={e=>setQuery(e.target.value)}/></label>
        <div className="wallet-list" aria-label="Tus boletos">{groups.map(group=>{const event=ticketEvent(group.ticket,events),image=group.ticket.image??event?.image;return <section className="wallet-group" key={group.key} aria-label={`${publicLabel(group.ticket.artist)}, ${group.tickets.length} entradas`}>
          <header className="wallet-group-header">{image?<Photo image={image} mode="poster"/>:<span className="wallet-archive-thumb">AFR</span>}<div><strong>{publicLabel(group.ticket.artist)}</strong><small>{group.ticket.dateFormatted} · {group.ticket.city}</small><span>{group.tickets.length} {group.tickets.length===1?'entrada':'entradas'}</span></div></header>
          {group.tickets.map((ticket,index)=><button key={ticket.ticketId} className={`wallet-list-item ${ticket.ticketId===selected?.ticketId?'is-active':''}`} aria-pressed={ticket.ticketId===selected?.ticketId} aria-label={`${ticketReference(ticket.ticketId)}, ${publicLabel(ticket.zoneName)}, ${publicLabel(ticket.holderName)}`} onClick={()=>{setSelectedId(ticket.ticketId);setView('detail');}}><div><strong>{publicLabel(ticket.zoneName)} <span>· {publicLabel(ticket.holderName)}</span></strong><small>Boleto {index+1} · {ticketReference(ticket.ticketId)}</small></div><span aria-hidden="true">↗</span></button>)}
        </section>})}</div>
        {!filtered.length&&<div className="wallet-empty"><strong>{section==='upcoming'?'Tu próxima gran noche está por venir.':'Aún no hay pases en este historial.'}</strong><p>{query?'Prueba con otro término.':section==='upcoming'?'Tus pases anteriores siguen en Historial. Elige una nueva experiencia para llenar tu Wallet.':'Las entradas utilizadas, antiguas o de fechas pasadas aparecerán aquí.'}</p><Link className="btn btn--accent" to="/eventos" onClick={close}>Explorar eventos →</Link></div>}
      </aside><div ref={detail} className="wallet-detail" tabIndex={-1}>
        {view==='qr'&&selected?<section className="wallet-qr-focus"><button className="link-btn" onClick={()=>setView('detail')}>← Volver al boleto</button><span className="eyebrow">AFORO / BOLETO DIGITAL</span><h3>{publicLabel(selected.artist)}</h3><TicketQr ticket={selected} large/><code className="ticket-id">{ticketReference(selected.ticketId)}</code><p>QR legible de demostración.<br/>No está firmado ni es válido para ingreso.</p></section>:view==='delete'&&selected?<section className="wallet-delete"><span className="eyebrow">ELIMINACIÓN LOCAL</span><h3>¿Eliminar este pase?</h3><p>{publicLabel(selected.artist)} · {displayTier(selected.zoneName)}</p><p>Se quitará de esta billetera. No representa una cancelación ni reembolso.</p><button className="btn btn--accent" onClick={()=>{removeDemoTicket(selected.ticketId);setSelectedId('');setView('list');}}>Sí, eliminar pase</button><button className="link-btn" onClick={()=>setView('detail')}>Conservar mi pase</button></section>:selected?<><button className="wallet-back link-btn" onClick={()=>setView('list')}>← Volver a mis entradas</button><DigitalTicket key={selected.ticketId} ticket={selected} events={events} onQr={()=>setView('qr')} onDelete={()=>setView('delete')} onClose={close}/></>:<div className="wallet-cover"><span>AFORO / WALLET</span><strong>La música<br/>también se<br/><em>guarda.</em></strong><p>Tus entradas y recuerdos, juntos.</p></div>}
      </div></div>}
    </div>
  </dialog>;
}
