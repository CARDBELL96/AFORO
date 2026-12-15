import { StudioIcon } from '../components/StudioIcon';
import { RefreshCw, ScanLine, Ticket, Users, CircleAlert } from 'lucide-react';
import { StudioSectionSkeleton } from '../components/StudioSectionSkeleton';
import { useEffect, useState } from 'react';
import { api } from '../core';
import type { EventData } from '../models';
import './connected-operations.css';

type Section='Entradas'|'Audiencia'|'Accesos';
type Ticket={id:string;orderId:string;sectorId:string;issuedAt:string|null;unitCents:number|null;revoked:boolean;used:boolean};
interface Data {
  tickets:{rows:Ticket[];hasMore:boolean};
  buyers:{sectorId:string|null;buyers:number;issued:number}[];
  activity:{
    gates:{id:string;gate:string;sectorId:string}[];
    history:{gate:string;sectorId:string;scannedAt:string;admitted:boolean}[];
    sectors:{sectorId:string;admitted:number;rejected:number}[];
  };
  inventory:{id:string;capacity:number;sold:number;held:number}[];
}
const status=(ticket:Ticket)=>ticket.revoked?'Revocada':ticket.used?'Utilizada':'Emitida';
const date=(value:string|null)=>value?new Date(value).toLocaleString('es-PE'):'—';
function csv(rows:(string|number|null)[][], name:string) {
  const content=rows.map(row=>row.map(value=>{
    const text=String(value??'');
    const safe=/^[\s=+@-]/.test(text)?"'"+text:text;
    return '"'+safe.replaceAll('"','""')+'"';
  }).join(',')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\ufeff',content],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;
  link.download=name+'.csv';
  link.click();
  window.setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export default function ConnectedOperations({section,events,organizationId,openTeam}:{
  section:Section; events:EventData[]; organizationId:string;openTeam?:()=>void;
}) {
  const published=events.filter(event=>event.publishedEventId);
  const [eventId,setEventId]=useState(published[0]?.id??'');
  const event=published.find(item=>item.id===eventId);
  const [sector,setSector]=useState('');
  const [query,setQuery]=useState('');
  const [search,setSearch]=useState('');
  const [page,setPage]=useState(0);
  const [data,setData]=useState<Data>();
  const [error,setError]=useState('');
  const [ticket,setTicket]=useState<Ticket>();
  const [ticketStatus,setTicketStatus]=useState('');
  const [gate,setGate]=useState('');
  const [refresh,setRefresh]=useState(0);
  const [pending,setPending]=useState(false);
  const [scope,setScope]=useState('');
  const filterKey=JSON.stringify([organizationId,eventId,sector,search,page]);
  useEffect(()=>{
    const controller=new AbortController();
    let active=true;
    setPending(Boolean(eventId));
    if(scope!==filterKey)setData(undefined);
    setTicket(undefined);
    setError('');
    if(eventId) void api<Data>('/studio/operations',{organizationId,eventId,sector,query:search,page},{signal:controller.signal})
      .then(result=>{if(active){setScope(filterKey);setData(result);}})
      .catch(reason=>{if(active)setError(reason instanceof Error?reason.message:'Error al consultar el evento.');}).finally(()=>{if(active)setPending(false)});
    return ()=>{active=false;controller.abort();};
  },[organizationId,eventId,sector,search,page,refresh]);
  const sectorName=(id:string)=>event?.sectors?.find(item=>item.id===id)?.name??id;
  const inventory=data?.inventory.filter(item=>!sector||item.id===sector)??[];
  const attendance=data?.activity.sectors.filter(item=>!sector||item.sectorId===sector)??[];
  const ticketTotals=data?.buyers.find(item=>item.sectorId===(sector||null));
  const buyers=ticketTotals?.buyers??0;
  const admitted=attendance.reduce((sum,item)=>sum+item.admitted,0);
  const rejected=attendance.reduce((sum,item)=>sum+item.rejected,0);
  const rows=data?.activity.history.filter(item=>(!sector||item.sectorId===sector)&&(!gate||item.gate===gate))??[];
  const ticketRows=data?.tickets.rows.filter(item=>!ticketStatus||status(item)===ticketStatus)??[];
  return <section className="connected-ops">
    <header><h2><StudioIcon icon={section==='Accesos'?ScanLine:section==='Entradas'?Ticket:Users} tone="info"/> {section}</h2>{section==='Accesos' && <button className="secondary" onClick={openTeam}>Administrar operadores</button>}</header>
    {!published.length ? <p>Aún no hay eventos publicados en esta organización.</p> : <>
      <div className="connected-filters">
        <label>Evento<select value={eventId} onChange={e=>{setEventId(e.target.value);setSector('');setGate('');setPage(0);}}>
          {published.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <label>Sector<select value={sector} onChange={e=>{setSector(e.target.value);setPage(0);}}>
          <option value="">Todos</option>{event?.sectors?.map(item=>item.id&&<option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
        <button type="button" className="secondary" onClick={()=>setRefresh(value=>value+1)} disabled={pending}><StudioIcon icon={RefreshCw} size="sm"/> {pending?"Actualizando…":"Actualizar"}</button>
      </div>
      {error && <p role="alert"><StudioIcon icon={CircleAlert} tone="danger"/> {error}</p>}
      {!data&&!error&&<StudioSectionSkeleton kind="table"/>}
      {data&&<>
        <div className="connected-metrics">
          {(section==='Entradas' ? [
            ['Emitidas',ticketTotals?.issued??0],
            ['Reservadas',inventory.reduce((n,s)=>n+s.held,0)],
            ['Disponibles',inventory.reduce((n,s)=>n+s.capacity-s.sold-s.held,0)],
            ['Utilizadas en puerta asignada',admitted],
          ] : section==='Audiencia' ? [['Compradores únicos',buyers],['Asistentes confirmados',admitted]]
            : [['Admisiones confirmadas',admitted],['Reintentos rechazados',rejected],['Aforo',inventory.reduce((n,s)=>n+s.capacity,0)]])
            .map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}
        </div>
        {section==='Entradas' && <>
          <form className="connected-filters" onSubmit={e=>{e.preventDefault();setSearch(query.trim());setPage(0);}}>
            <label>Buscar ID de boleto u orden<input value={query} maxLength={36} pattern="[a-fA-F0-9\-]*" onChange={e=>setQuery(e.target.value)}/></label>
            <button className="secondary">Buscar</button>
            <label>Estado en esta página<select value={ticketStatus} onChange={e=>setTicketStatus(e.target.value)}>
              <option value="">Todos</option><option>Emitida</option><option>Utilizada</option><option>Revocada</option>
            </select></label>
            <button type="button" className="secondary" disabled={!ticketRows.length} onClick={()=>csv([
              ['Boleto','Orden','Sector','Estado','Emisión'],...ticketRows.map(item=>[item.id,item.orderId,sectorName(item.sectorId),status(item),item.issuedAt])
            ],'aforo-entradas-pagina-'+(page+1))}>Exportar página CSV</button>
          </form>
          <div className="connected-table"><table><thead><tr><th>Boleto</th><th>Sector</th><th>Estado</th><th>Emisión</th><th>Detalle</th></tr></thead>
            <tbody>{ticketRows.map(item=><tr key={item.id}><td>{item.id.slice(0,8)}</td><td>{sectorName(item.sectorId)}</td>
              <td>{status(item)}</td><td>{date(item.issuedAt)}</td><td><button className="secondary" onClick={()=>setTicket(item)}>Ver</button></td></tr>)}</tbody></table></div>
          {!ticketRows.length&&<p>No hay boletos para esta consulta.</p>}
          <div className="connected-filters"><button className="secondary" disabled={!page} onClick={()=>setPage(page-1)}>Anterior</button>
            <span>Página {page+1}</span><button className="secondary" disabled={!data.tickets.hasMore} onClick={()=>setPage(page+1)}>Siguiente</button></div>
          {ticket&&<div className="connected-detail"><h3>Boleto {ticket.id}</h3><p>Orden {ticket.orderId}</p>
            <p>{sectorName(ticket.sectorId)} · {status(ticket)} · {date(ticket.issuedAt)}</p>
            {ticket.unitCents!==null&&<p>Importe simulado: S/ {(ticket.unitCents/100).toFixed(2)}</p>}
            <button className="secondary" onClick={()=>setTicket(undefined)}>Cerrar detalle</button></div>}
        </>}
        {section==='Audiencia' && <>
          <h3>Distribución por sector</h3>
          <div className="connected-bars">{inventory.map(item=>{
            const count=attendance.find(row=>row.sectorId===item.id)?.admitted??0;
            const purchasers=data.buyers.find(row=>row.sectorId===item.id)?.buyers??0;
            return <div key={item.id}><strong>{sectorName(item.id)}</strong><p>{purchasers} compradores · {count} admisiones de {item.capacity} plazas</p>
              <meter min={0} max={Math.max(1,item.capacity,count)} value={count} aria-label={'Asistencia '+sectorName(item.id)}/></div>;
          })}</div>
          <button className="secondary" disabled={!inventory.length} onClick={()=>csv([['Sector','Compradores únicos','Asistentes'],
            ...inventory.map(item=>[sectorName(item.id),data.buyers.find(row=>row.sectorId===item.id)?.buyers??0,attendance.find(row=>row.sectorId===item.id)?.admitted??0])],
            'aforo-audiencia')}>Exportar agregados CSV</button>
        </>}
        {section==='Accesos' && <>
          <h3>Puertas asignadas</h3><ul>{data.activity.gates.filter(item=>!sector||item.sectorId===sector)
            .map(item=><li key={item.id}>{item.gate} · {sectorName(item.sectorId)}</li>)}</ul>
          {!data.activity.gates.length&&<p>Sin puertas asignadas para este evento.</p>}
          <h3>Últimos 100 intentos registrados</h3>
          <label>Puerta<select value={gate} onChange={e=>setGate(e.target.value)}><option value="">Todas</option>
            {[...new Set(data.activity.gates.map(item=>item.gate))].map(name=><option key={name}>{name}</option>)}</select></label>
          <div className="connected-table"><table><thead><tr><th>Hora</th><th>Puerta</th><th>Sector</th><th>Resultado</th></tr></thead>
            <tbody>{rows.map((item,index)=><tr key={index}><td>{date(item.scannedAt)}</td><td>{item.gate}</td>
              <td>{sectorName(item.sectorId)}</td><td>{item.admitted?'Admisión confirmada':'Entrada ya utilizada'}</td></tr>)}</tbody></table></div>
          {!rows.length&&<p>Sin intentos para esta consulta.</p>}
        </>}
      </>}
    </>}
  </section>;
}
