import {useState,type FormEvent} from 'react';
import {Building2,Copy,KeyRound,ShieldCheck,UserPlus} from 'lucide-react';
import {api} from '../core';
import './connected-operations.css';

export type GlobalOverview={
  organizations:number;organizers:number;operators:number;invitations:number;
  suspendedOrganizations:number;
  directory:{id:string;name:string;suspended:boolean;owners:string[]}[]|null;
  accounts:{id:string;name:string;email:string;suspended:boolean;verified?:boolean;administrativelyActivated?:boolean;mustChangePassword?:boolean;admin:boolean;roles:string[]}[]|null;
  events:{published:number;recent:{organizationId:string;title:string;published:boolean}[]};
  audit:{id:string;actor:string;action:string;target:string;at:string}[]|null;
};
type CredentialReceipt={
  id:string;name:string;email:string;role?:string;temporaryPassword:string;temporaryPasswordExpiresAt:string;
  administrativelyActivated?:boolean;
};
const operations={
  createOrganization:'Crear organización',renameOrganization:'Renombrar organización',
  suspendOrganization:'Suspender organización',resumeOrganization:'Reactivar organización',
  suspendAccount:'Suspender cuenta',resumeAccount:'Reactivar cuenta',
  revokeSessions:'Revocar sesiones activas',
  resetTemporaryPassword:'Emitir nueva contraseña temporal',
  addOwner:'Añadir propietario',removeOwner:'Retirar propietario',
  grantAdmin:'Conceder administración global',revokeAdmin:'Retirar administración global',
};
export default function AdminOverview({data,name,busy,error,refresh,exit,profile}:{
  data:GlobalOverview;name:string;busy:boolean;error:string;refresh:()=>void;exit:()=>void;profile:()=>void;
}){
  const [query,setQuery]=useState('');
  const [accountType,setAccountType]=useState('');
  const [action,setAction]=useState<keyof typeof operations>('createOrganization');
  const [result,setResult]=useState('');
  const [failed,setFailed]=useState(false);
  const [saving,setSaving]=useState(false);
  const [invitation,setInvitation]=useState('');
  const [credentials,setCredentials]=useState<CredentialReceipt|null>(null);
  const [copied,setCopied]=useState(false);
  const rows=(data.directory??[]).filter(org=>org.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const accounts=data.accounts??[];
  const organizationTarget=['renameOrganization','suspendOrganization','resumeOrganization'].includes(action);
  const ownerAction=action==='addOwner'||action==='removeOwner';
  async function apply(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    const input=Object.fromEntries(new FormData(form));
    setSaving(true);setResult('');setFailed(false);setCredentials(null);setCopied(false);
    try{
      if(action==='resetTemporaryPassword'){
        const received=await api<CredentialReceipt>('/studio/admin/accounts/reset-password',{target:input.target});
        setCredentials(received);
        setResult('Nueva contraseña temporal generada. Cópiala ahora; no volverá a mostrarse.');
      }else{
        await api('/studio/admin/action',{...input,action});
        setResult('Operación registrada.');
      }
      form.reset();refresh();
    }
    catch(reason){setFailed(true);setResult(reason instanceof Error?reason.message:'No se pudo completar la operación.');}
    finally{setSaving(false);}
  }
  async function createAccount(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const form=event.currentTarget;
    const dataForm=new FormData(form);
    setSaving(true);setResult('');setFailed(false);setCredentials(null);setCopied(false);
    try{
      const received=await api<CredentialReceipt>('/studio/admin/accounts/create',{
        organizationId:String(dataForm.get('organizationId')??''),
        name:String(dataForm.get('name')??''),
        email:String(dataForm.get('email')??''),
        role:String(dataForm.get('role')??'GATE_OPERATOR'),
        activateAdministratively:dataForm.get('activateAdministratively')==='on',
      });
      setCredentials(received);
      form.reset();
      setResult('Cuenta creada. Entrega estas credenciales iniciales de forma privada; deberá cambiar la contraseña al iniciar sesión.');
      refresh();
    }catch(reason){setFailed(true);setResult(reason instanceof Error?reason.message:'No se pudo crear la cuenta.');}
    finally{setSaving(false);}
  }
  async function copyCredentials(){
    if(!credentials)return;
    const text=`Cuenta AFORO (${credentials.role==='ORGANIZER'?'Studio · Organizador':credentials.role==='GATE_OPERATOR'?'Access · Operador':'Acceso administrativo'})\nNombre: ${credentials.name}\nCorreo: ${credentials.email}\nContraseña temporal (vigencia 24 h): ${credentials.temporaryPassword}\nNota: Al iniciar sesión deberás definir una contraseña nueva de al menos 12 caracteres.`;
    try{await navigator.clipboard.writeText(text);setCopied(true);}catch{setCopied(false);}
  }
  async function invite(event:FormEvent<HTMLFormElement>){
    event.preventDefault();
    const input=Object.fromEntries(new FormData(event.currentTarget));
    setSaving(true);setResult('');setFailed(false);setInvitation('');
    try{
      const received=await api<{token:string;delivery:string}>('/studio/admin/invitations',input);
      setInvitation(location.origin+'/#invitation='+encodeURIComponent(received.token));
      setResult(received.delivery==='accepted_by_provider'?'Resend aceptó el envío.':'Enlace listo para entrega privada.');
      refresh();
    }catch(reason){setFailed(true);setResult(reason instanceof Error?reason.message:'No se pudo emitir la invitación.');}
    finally{setSaving(false);}
  }
  return <main className="studio-entry">
    <aside className="studio-entry-brand">
      <div className="studio-wordmark">AFORO <span>STUDIO</span></div>
      <ShieldCheck aria-hidden="true" size={34}/>
      <h1>Administrador Plus</h1>
      <p>{name}</p>
      <button className="secondary" disabled={busy} onClick={profile}>Mi perfil</button>
      <button className="secondary" disabled={busy} onClick={exit}>Cambiar cuenta o cerrar sesión</button>
    </aside>
    <section className="connected-ops">
      <header><h2>Resumen global</h2><button className="secondary" onClick={refresh} disabled={busy}>Actualizar</button></header>
      {error&&<p role="alert">{error}</p>}
      <div className="connected-metrics">
        {Object.entries({'Organizaciones':data.organizations,'Organizaciones suspendidas':data.suspendedOrganizations,'Organizadores activos':data.organizers,
          'Operadores activos':data.operators,'Invitaciones pendientes':data.invitations,'Eventos publicados':data.events.published}).map(([label,value])=>
            <div key={label}><span>{label}</span><strong>{value}</strong></div>)}
      </div>
      <h3><Building2 aria-hidden="true" size={16}/> Organizaciones</h3>
      <label>Buscar en el directorio<input type="search" value={query} onChange={event=>setQuery(event.target.value)}/></label>
      <ul>{rows.map(org=><li key={org.id}>{org.name} · {org.suspended?'Suspendida':'Activa'} · {org.owners.length} propietarios</li>)}</ul>
      {!rows.length&&<p>No hay organizaciones que coincidan.</p>}
      <h3>Eventos por organización</h3>
      <ul>{data.events.recent.filter(event=>rows.some(org=>org.id===event.organizationId)).map((event,index)=>
        <li key={index}>{event.title} · {rows.find(org=>org.id===event.organizationId)?.name} · {event.published?'Publicado':'Borrador'}</li>)}</ul>
      <h3>Cuentas</h3>
      <label>Aplicación<select value={accountType} onChange={event=>setAccountType(event.target.value)}>
        <option value="">Todas</option><option value="ORGANIZER">Studio</option><option value="GATE_OPERATOR">Access</option></select></label>
      <ul>{accounts.filter(account=>!accountType||account.roles.includes(accountType)).map(account=>
        <li key={account.id}>{account.name} · {account.email} · {account.suspended?'Suspendida':'Activa'} · {account.verified?'Correo verificado':account.administrativelyActivated?'Activada administrativamente (correo sin verificar)':'Correo sin verificar'}{account.mustChangePassword?' · Cambio de contraseña pendiente':''}{account.admin?' · Administrador Plus':''}</li>)}</ul>
      <h3><UserPlus aria-hidden="true" size={16}/> Crear cuenta directa (modo académico)</h3>
      <form className="connected-settings" onSubmit={createAccount}>
        <label>Nombres y apellidos<input name="name" maxLength={100} required placeholder="Ej. Lucía Mendoza"/></label>
        <label>Correo electrónico<input name="email" type="email" maxLength={120} required placeholder="colaborador@aforo.pe"/></label>
        <label>Rol<select name="role" defaultValue="GATE_OPERATOR">
          <option value="ORGANIZER">Organizador · AFORO Studio</option>
          <option value="GATE_OPERATOR">Operador · AFORO Access</option>
        </select></label>
        <label>Organización<select name="organizationId" required defaultValue="">
          <option value="">Selecciona una organización</option>
          {(data.directory??[]).filter(org=>!org.suspended).map(org=><option key={org.id} value={org.id}>{org.name} · {org.id.slice(0,8)}</option>)}
        </select></label>
        <label><input type="checkbox" name="activateAdministratively" defaultChecked/> Activar administrativamente en modo académico (sin marcar el correo como verificado)</label>
        <button className="primary" disabled={busy||saving}>Crear cuenta y generar contraseña temporal</button>
      </form>
      {credentials&&<div className="connected-settings" role="status" aria-live="polite" style={{border:'1px solid var(--lime,#d8f36a)',padding:'1rem',borderRadius:'12px'}}>
        <strong><KeyRound aria-hidden="true" size={16}/> Credenciales iniciales (se muestran una sola vez)</strong>
        <p style={{margin:'0.25rem 0'}}><strong>Nombre:</strong> {credentials.name} · <strong>Correo:</strong> {credentials.email}</p>
        <label>Contraseña temporal (vence {new Date(credentials.temporaryPasswordExpiresAt).toLocaleString('es-PE')})
          <input readOnly value={credentials.temporaryPassword} onFocus={event=>event.target.select()}/>
        </label>
        <p style={{margin:'0.25rem 0',fontSize:'0.875rem'}}>El usuario deberá cambiar obligatoriamente esta contraseña en su primer inicio de sesión. El correo permanece sin verificar.</p>
        <button type="button" className="secondary" onClick={copyCredentials}><Copy aria-hidden="true" size={15}/> {copied?'Credenciales copiadas':'Copiar credenciales iniciales'}</button>
      </div>}
      <form className="connected-settings" onSubmit={apply}>
        <label>Operación<select value={action} onChange={event=>{setAction(event.target.value as keyof typeof operations);setResult('');}}>
          {Object.entries(operations).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <label>{organizationTarget?'Organización':'Cuenta'}<select key={action} name="target" required defaultValue="">
          <option value="">Selecciona una opción</option>
          {organizationTarget?(data.directory??[]).map(org=><option key={org.id} value={org.id}>{org.name} · {org.id.slice(0,8)}</option>)
            :accounts.map(account=><option key={account.id} value={account.id}>{account.name} · {account.email}</option>)}
        </select></label>
        {ownerAction&&<label>Organización<select name="organizationId" required defaultValue="">
          <option value="">Selecciona una organización</option>
          {(data.directory??[]).map(org=><option key={org.id} value={org.id}>{org.name} · {org.id.slice(0,8)}</option>)}
        </select></label>}
        {(action==='createOrganization'||action==='renameOrganization')&&<label>Nombre<input name="name" maxLength={120} required/></label>}
        <label><input key={action} type="checkbox" required/> Confirmo esta operación administrativa</label>
        <button className="primary" disabled={busy||saving}>Aplicar operación</button>
      </form>
      <h3>Invitar a una organización</h3>
      <form className="connected-settings" onSubmit={invite}>
        <label>Organización<select name="organizationId" required defaultValue=""><option value="">Selecciona una organización</option>
          {(data.directory??[]).filter(org=>!org.suspended).map(org=><option key={org.id} value={org.id}>{org.name} · {org.id.slice(0,8)}</option>)}
        </select></label>
        <label>Nombre<input name="name" maxLength={100} required/></label>
        <label>Correo<input name="email" type="email" maxLength={120} required/></label>
        <label>Rol<select name="role"><option value="GATE_OPERATOR">Operador de Access</option><option value="ORGANIZER">Organizador</option></select></label>
        <button className="secondary" disabled={busy||saving}>Emitir invitación</button>
        {invitation&&<label>Enlace privado<input readOnly value={invitation} onFocus={event=>event.target.select()}/></label>}
      </form>
      {result&&<p role={failed?'alert':'status'}>{result}</p>}
      <h3>Auditoría reciente</h3>
      <ul>{(data.audit??[]).map(entry=><li key={entry.id}>{entry.action} · {entry.target} · {entry.actor} · {new Date(entry.at).toLocaleString('es-PE')}</li>)}</ul>
      {!data.audit?.length&&<p>Aún no hay operaciones registradas.</p>}
    </section>
  </main>;
}
