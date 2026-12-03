import {useEffect,useState,type FormEvent} from 'react';
import {api} from '../core';

type Invitation={id:string;name:string;email:string;role:string;status:string;expiresAt:string};
type InvitationReceipt={token:string;delivery:'manual'|'accepted_by_provider'};
export default function TeamInvitations({organizationId}:{organizationId:string}){
  const [items,setItems]=useState<Invitation[]>([]);
  const [link,setLink]=useState('');
  const [delivery,setDelivery]=useState<InvitationReceipt['delivery']>('manual');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const refresh=async()=>setItems(await api<Invitation[]>('/studio/team/invitations',{organizationId}));
  function showLink(receipt:InvitationReceipt){
    const url=new URL('/',location.origin);
    url.hash=new URLSearchParams({invitation:receipt.token}).toString();
    setLink(url.toString());
    setDelivery(receipt.delivery);
  }
  useEffect(()=>{void refresh().catch(e=>setError(e.message));},[organizationId]);
  async function execute(action:()=>Promise<void>){
    setBusy(true);setError('');setLink('');
    try{await action();await refresh();}
    catch(e){setError(e instanceof Error?e.message:'No se pudo completar la operación.');}
    finally{setBusy(false);}
  }
  function create(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const input=Object.fromEntries(new FormData(event.currentTarget));
    void execute(async()=>{
      const result=await api<InvitationReceipt>('/studio/team/invitations/create',{...input,organizationId});
      showLink(result);
    });
  }
  return <section className="connected-ops" aria-label="Invitaciones">
    <h3>Invitaciones</h3>
    {error&&<p role="alert">{error}</p>}
    <form className="connected-settings" onSubmit={create}>
      <label>Nombre del colaborador<input name="name" required maxLength={100}/></label>
      <label>Correo<input name="email" type="email" required maxLength={120}/></label>
      <label>Rol<select name="role"><option value="GATE_OPERATOR">Operador de Access</option><option value="ORGANIZER">Organizador</option></select></label>
      <button className="secondary" disabled={busy}>Crear enlace</button>
    </form>
    {link&&<label>Enlace privado · válido por 24 horas<input readOnly value={link} onFocus={event=>event.target.select()}/></label>}
    {link&&<p>{delivery==='accepted_by_provider'?'Resend aceptó el envío.':'Comparte el enlace por un canal privado.'} El correo del destinatario debe verificarse en AFORO.</p>}
    <ul>{items.map(item=><li key={item.id}>
      {item.name} · {item.email} · {item.role==='ORGANIZER'?'Organizador':'Operador'} · {({pending:'Pendiente',accepted:'Aceptada',cancelled:'Cancelada',expired:'Vencida'} as Record<string,string>)[item.status]}
      {item.status==='pending'&&<button className="secondary" disabled={busy} onClick={()=>void execute(async()=>{
        await api('/studio/team/invitations/cancel',{organizationId,invitationId:item.id});
      })}>Cancelar invitación</button>}
      {['pending','expired'].includes(item.status)&&<button className="secondary" disabled={busy} onClick={()=>void execute(async()=>{
        const result=await api<InvitationReceipt>('/studio/team/invitations/renew',{organizationId,invitationId:item.id});
        showLink(result);
      })}>Renovar enlace</button>}
    </li>)}</ul>
  </section>;
}
