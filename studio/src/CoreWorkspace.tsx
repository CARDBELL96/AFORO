import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight, Building2, ScanLine, ShieldCheck } from 'lucide-react';
import App from './App';
import { api, CoreRequestError, loadWorkspace, StudioOrganization, type Organization } from './core';
import AdminOverview, {type GlobalOverview} from './pages/AdminOverview';
import './workspace.css';

type Mode = 'login' | 'register' | 'verify' | 'forgot' | 'changePassword';
type Workspace = Awaited<ReturnType<typeof loadWorkspace>>;
type Profile = { email: string; verified: boolean; administrativelyActivated?: boolean; mustChangePassword?: boolean; name: string; phone?: string; avatar?: string };
type Member = { id:string; name:string; email:string; role:'ORGANIZER'|'GATE_OPERATOR'; suspended:boolean; revoked:boolean };
const memberStatus=(member:Member)=>member.revoked?'Revocado':member.suspended?'Suspendido':'Activo';

const titles: Record<Mode, string> = {
  login: 'Inicia sesión', register: 'Crea tu cuenta', verify: 'Verifica tu correo', forgot: 'Recupera tu acceso', changePassword: 'Cambia tu contraseña temporal',
};

export default function CoreWorkspace() {
  const [invite,setInvite]=useState(()=>new URLSearchParams(location.hash.slice(1)).get('invitation')??'');
  const [organizations, setOrganizations] = useState<Organization[]>();
  const [selected, setSelected] = useState<Organization>();
  const [workspace, setWorkspace] = useState<Workspace>();
  const [team, setTeam] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [memberQuery,setMemberQuery]=useState('');
  const [statusFilter,setStatusFilter]=useState('');
  const [eventId, setEventId] = useState('');
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [accountName, setAccountName] = useState('');
  const [profile, setProfile] = useState<Profile>();
  const [accountAvatar, setAccountAvatar] = useState<string>();
  const [organizationQuery, setOrganizationQuery] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [admin,setAdmin]=useState<GlobalOverview>();
  const [adminView,setAdminView]=useState(true);
  const refresh = async () => {
    try{
      setAdmin(await api<GlobalOverview>('/studio/admin/overview'));
      setAdminView(true);
      setOrganizations([]);
    }catch(reason){
      if(reason instanceof CoreRequestError&&reason.status===401){
        leave();
        setAdmin(undefined);
        setOrganizations(undefined);
        setProfile(undefined);
        switchMode('login');
        return;
      }
      if(!(reason instanceof CoreRequestError)||reason.status!==403)throw reason;
      setAdmin(undefined);
      setOrganizations((await api<Organization[]>('/studio/organizations')).filter(org=>org.role==='ORGANIZER'));
    }
  };

  useEffect(() => {
    if(invite)history.replaceState(null,'',location.pathname+location.search);
    void api<Profile>('/identity/profile').then(profile => {
      setEmail(profile.email);
      setAccountName(profile.name);
      setAccountAvatar(profile.avatar);
      if (profile.mustChangePassword) { setMode('changePassword'); return; }
      if (profile.verified || profile.administrativelyActivated) return refresh();
      setMode('verify');
    }).catch(() => undefined);
  }, []);

  function switchMode(next: Mode) {
    setMode(next);
    setError('');
    setNotice('');
  }

  async function run(action: () => Promise<void>) {
    setError('');
    setNotice('');
    setLoading(true);
    try { await action(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'API Core no disponible.'); }
    finally { setLoading(false); }
  }

  function submit(event: FormEvent<HTMLFormElement>, action: (input: Record<string, FormDataEntryValue>) => Promise<void>) {
    event.preventDefault();
    const input = Object.fromEntries(new FormData(event.currentTarget));
    void run(() => action(input));
  }

  async function authenticate(input: Record<string, FormDataEntryValue>) {
    if (mode === 'register') {
      await api('/identity/register', input);
      switchMode('login');
      setNotice('Revisa tu correo y luego inicia sesión para confirmar el código.');
    } else if (mode === 'forgot') {
      await api('/identity/forgot-password', input);
      setNotice('Si la cuenta está verificada, recibirás un enlace para cambiar la contraseña.');
    } else if (mode === 'changePassword') {
      const currentPassword = String(input.currentPassword ?? '');
      const password = String(input.password ?? '');
      await api('/identity/change-password', { currentPassword, password });
      const next = await api<Profile>('/identity/login', { email, password });
      setEmail(next.email);
      setAccountName(next.name);
      setAccountAvatar(next.avatar);
      if (next.verified || next.administrativelyActivated) await refresh();
      else switchMode('verify');
    } else if (mode === 'verify') {
      await api('/identity/verify-email', {...input, email});
      await refresh();
    } else {
      const profile = await api<Profile>('/identity/login', input);
      setEmail(profile.email);
      setAccountName(profile.name);
      setAccountAvatar(profile.avatar);
      if (profile.mustChangePassword) {
        switchMode('changePassword');
        setNotice('Por seguridad, define una contraseña personal (mínimo 12 caracteres) antes de acceder.');
      } else if (profile.verified || profile.administrativelyActivated) await refresh();
      else switchMode('verify');
    }
  }

  async function open(org: Organization) {
    setWorkspace(await loadWorkspace(org.id));
    setSelected(org);
    setEventId('');
  }

  function leave() {
    setTeam(false);
    setMembers([]);
    setMemberQuery('');
    setStatusFilter('');
    setSelected(undefined);
    setWorkspace(undefined);
  }
  async function refreshMembers(org: Organization) {
    setMembers(await api<Member[]>('/studio/team',{organizationId:org.id}));
  }
  async function openTeam(org: Organization) {
    location.hash = 'operaciones/equipo';
    await open(org);
  }

  async function signOut(message = 'Sesión cerrada correctamente.') {
    await api('/identity/logout', {});
    leave();
    setOrganizations(undefined);
    setAdmin(undefined);
    setProfile(undefined);
    setAccountAvatar(undefined);
    setAccountName('');
    setEmail('');
    setOrganizationQuery('');
    switchMode('login');
    setNotice(message);
  }

  if(admin&&adminView)return <AdminOverview data={admin} name={accountName} email={email} avatar={accountAvatar} busy={loading} error={error}
    refresh={()=>void run(refresh)}
    switchAccount={()=>void run(()=>signOut('Inicia sesión con otra cuenta.'))}
    exit={()=>void run(()=>signOut('Sesión cerrada correctamente.'))}
    profile={()=>void run(async()=>{setProfile(await api<Profile>('/identity/profile'));setAdminView(false);})}/>;
  if (selected && workspace && !team) return <StudioOrganization.Provider value={selected}>
    <App key={selected.id} organizationCore={selected} initialWorkspace={workspace} leaveWorkspace={leave}
      openTeam={() => { location.hash = 'operaciones/equipo'; }}
      openProfile={() => {leave();void run(async () => setProfile(await api<Profile>('/identity/profile')));}}
      accountName={accountName}
      accountEmail={email}
      accountAvatar={accountAvatar}
      switchAccount={() => {leave();void run(() => signOut('Inicia sesión con otra cuenta.'));}}
      signOut={() => {leave();void run(() => signOut('Sesión cerrada correctamente.'));}} />
  </StudioOrganization.Provider>;

  const published = workspace?.events.filter(event => event.publishedEventId) ?? [];
  const sectors = published.find(event => event.id === eventId)?.sectors ?? [];
  const filteredMembers=members.filter(member=>
    (!statusFilter || memberStatus(member)===statusFilter) &&
    (member.name+' '+member.email).toLocaleLowerCase().includes(memberQuery.trim().toLocaleLowerCase()));

  return <main className="studio-entry">
    <aside className="studio-entry-brand">
      <div className="studio-wordmark">AFORO <span>STUDIO</span></div>
      <ShieldCheck aria-hidden="true" size={34} />
      <h1>Todo listo para abrir puertas.</h1>
      <p>El espacio de trabajo para organizaciones, eventos y operaciones de ingreso.</p>
    </aside>
    <div className="studio-entry-content">
      {error && <p className="studio-alert" role="alert">{error}</p>}
      {notice && <p className="studio-notice" role="status">{notice}</p>}
      {team && selected ? <>
        <button type="button" className="secondary" onClick={leave}>Volver a organizaciones</button>
        <h2>Equipo y permisos</h2>
        <p>{selected.name} · Asignaciones de Access</p>
        <h3>Miembros</h3>
        <label>Buscar por nombre o correo<input type="search" value={memberQuery} onChange={event=>setMemberQuery(event.target.value)}/></label>
        <label>Estado<select value={statusFilter} onChange={event=>setStatusFilter(event.target.value)}>
          <option value="">Todos los estados</option><option>Activo</option><option>Suspendido</option><option>Revocado</option>
        </select></label>
        {!filteredMembers.length && <p>No hay miembros que coincidan con los filtros.</p>}
        <ul className="studio-members">
          {filteredMembers.map(member => <li className="studio-org" key={member.id}>
            <div><strong>{member.name}</strong><span>{member.email}</span><br/>
              <small>{member.role==='ORGANIZER'?'Organizador':'Operador'} · {memberStatus(member)}</small>
            </div>
            {member.role==='GATE_OPERATOR' && !member.revoked && <><button className="secondary" disabled={loading}
              onClick={() => void run(async () => {
                await api('/studio/team/status',{organizationId:selected.id,memberId:member.id,suspended:!member.suspended});
                await refreshMembers(selected);
                setNotice(member.suspended?'Acceso reactivado.':'Acceso suspendido.');
              })}>{member.suspended?'Reactivar acceso':'Suspender acceso'}</button>
              <button className="secondary" disabled={loading} onClick={()=>{
                if (!window.confirm('¿Revocar definitivamente el acceso de '+member.name+'?')) return;
                void run(async()=>{
                  await api('/studio/team/status',{organizationId:selected.id,memberId:member.id,suspended:true,revoke:true});
                  await refreshMembers(selected);
                  setNotice('Membresía revocada.');
                });
              }}>Revocar acceso</button></>}
          </li>)}
        </ul>
        <p>El operador debe tener una cuenta AFORO con correo verificado.</p>
        {published.length ? <form onSubmit={event => submit(event, async input => {
          await api('/studio/assignments', {...input, organizationId: selected.id});
          await refreshMembers(selected);
          setNotice('Puesto asignado. El operador puede consultarlo en AFORO Access.');
        })}>
          <label>Correo del operador<input name="email" type="email" required /></label>
          <label>Evento<select name="eventId" value={eventId} required onChange={event => setEventId(event.target.value)}>
            <option value="">Selecciona un evento publicado</option>
            {published.map(event => <option key={event.id} value={event.id}>{event.name}</option>)}
          </select></label>
          <label>Puerta<input name="gate" required maxLength={120} /></label>
          <label>Sector<select key={eventId} name="sectorId" required><option value="">Selecciona un sector</option>
            {sectors.map(sector => sector.id && <option key={sector.id} value={sector.id}>{sector.name}</option>)}
          </select></label>
          <button className="primary" disabled={loading}>Asignar puesto</button>
        </form> : <p>Publica un evento con sectores para asignar un puesto.</p>}
      </> : organizations ? <>
        <h2>Organizaciones</h2>
        {admin&&<button className="secondary" onClick={()=>setAdminView(true)}>Volver a Administrador Plus</button>}
        {invite&&<button className="primary" disabled={loading} onClick={()=>void run(async()=>{
          await api('/studio/team/invitations/accept',{token:invite});
          setInvite('');
          await refresh();
          setNotice('Invitación aceptada. Si recibiste un rol de operador, inicia sesión en AFORO Access.');
        })}>Aceptar invitación</button>}
        <button className="secondary" disabled={loading} onClick={() => void run(async () => {
          setProfile(profile ? undefined : await api<Profile>('/identity/profile'));
        })}>{profile ? 'Cerrar perfil' : 'Mi perfil'}</button>
        {profile && <section>
          {profile.avatar && <img className="studio-avatar" src={profile.avatar} alt="Fotografía del perfil"/>}
          <p>{profile.email}</p>
          <form onSubmit={event => submit(event, async input => {
            const file=input.photo;
            let avatar:string|null|undefined=input.removePhoto ? null : undefined;
            if (file instanceof File && file.size) {
              if (file.size>48_000 || file.type!=='image/jpeg') throw new Error('Selecciona una imagen JPEG de hasta 48 KB.');
              avatar=await new Promise<string>((resolve,reject) => {
                const reader=new FileReader();
                reader.onload=()=>resolve(String(reader.result));
                reader.onerror=()=>reject(new Error('No se pudo leer la fotografía.'));
                reader.readAsDataURL(file);
              });
            }
            const updated=await api<Profile>('/identity/profile',{name:input.name,phone:input.phone || null,avatar});
            setProfile(updated);
            setAccountAvatar(updated.avatar);
            setNotice('Perfil actualizado.');
          })}>
            <label>Nombre y apellidos<input name="name" defaultValue={profile.name} required maxLength={100}/></label>
            <label>Teléfono internacional<input name="phone" type="tel" defaultValue={profile.phone} placeholder="+51900000000"/></label>
            <label>Fotografía JPEG · hasta 48 KB<input name="photo" type="file" accept="image/jpeg"/></label>
            {profile.avatar && <label><input name="removePhoto" type="checkbox"/>Retirar fotografía</label>}
            <button className="primary" disabled={loading}>Guardar perfil</button>
          </form>
          <form onSubmit={event => submit(event, async input => {
            await api('/identity/change-password',input);
            setProfile(undefined);
            setAccountAvatar(undefined);
            setOrganizations(undefined);
            switchMode('login');
            setNotice('Contraseña actualizada. Inicia sesión de nuevo.');
          })}>
            <label>Contraseña actual<input name="currentPassword" type="password" autoComplete="current-password" required/></label>
            <label>Contraseña nueva<input name="password" type="password" autoComplete="new-password" minLength={12} required/></label>
            <button className="secondary" disabled={loading}>Cambiar contraseña</button>
          </form>
        </section>}
        <label>Buscar organización<input type="search" value={organizationQuery} onChange={event => setOrganizationQuery(event.target.value)} /></label>
        {!organizations.some(org => org.name.toLocaleLowerCase().includes(organizationQuery.trim().toLocaleLowerCase())) &&
          <p>{organizations.length ? 'No se encontraron organizaciones.' : 'Crea una organización para comenzar.'}</p>}
        {organizations.filter(org => org.name.toLocaleLowerCase().includes(organizationQuery.trim().toLocaleLowerCase())).map(org => <div className="studio-org" key={org.id}>
          <strong><Building2 size={16} aria-hidden="true"/>{org.name} <small>Organizador · {org.id.slice(0,8)}</small></strong>
          <button className="secondary" disabled={loading} onClick={() => void run(() => open(org))}>Abrir</button>
          <button className="secondary" disabled={loading} onClick={() => void run(() => openTeam(org))}><ScanLine size={16} aria-hidden="true"/> Equipo</button>
        </div>)}
        <form onSubmit={event => submit(event, async input => { await api('/studio/organizations', input); await refresh(); })}>
          <label>Nombre de organización<input name="name" required maxLength={120} /></label>
          <button className="primary" disabled={loading}>Crear organización</button>
        </form>
        <div className="studio-session-actions">
          <button type="button" className="secondary" disabled={loading} onClick={() => void run(() => signOut('Inicia sesión con otra cuenta.'))}>Cambiar cuenta</button>
          <button type="button" className="danger-button" disabled={loading} onClick={() => void run(() => signOut('Sesión cerrada correctamente.'))}>Cerrar sesión</button>
        </div>
      </> : <>
        <h2>{titles[mode]}</h2>
        <form onSubmit={event => submit(event, authenticate)}>
          {mode === 'register' && <label>Nombre<input name="name" required maxLength={100} autoComplete="name" /></label>}
          {mode === 'verify' ? <><p>Introduce el código enviado a {email}.</p>
            <label>Código<input name="code" required pattern="[0-9]{6}" autoComplete="one-time-code" inputMode="numeric" /></label>
          </> : mode === 'changePassword' ? <>
            <p>Tu cuenta ({email}) tiene una contraseña temporal. Cámbiala ahora para habilitar el acceso.</p>
            <label>Contraseña temporal actual<input name="currentPassword" type="password" required autoComplete="current-password" /></label>
            <label>Nueva contraseña (mínimo 12 caracteres)<input name="password" type="password" required minLength={12} autoComplete="new-password" /></label>
          </> : <label>Correo<input name="email" type="email" value={email} onChange={event => setEmail(event.target.value)} required autoComplete="username" /></label>}
          {(mode === 'login' || mode === 'register') && <label>Contraseña<input name="password" type="password" required minLength={mode === 'register' ? 12 : undefined}
            autoComplete={mode === 'register' ? 'new-password' : 'current-password'} /></label>}
          <button className="primary" disabled={loading}>{loading ? 'Procesando…' : mode === 'forgot' ? 'Enviar enlace' : titles[mode]}<ArrowRight size={18} aria-hidden="true" /></button>
        </form>
        {mode === 'forgot' && <p className="studio-notice" style={{marginTop:'0.75rem'}}>Las cuentas administradas de Studio y Access pueden solicitar una contraseña provisional a su responsable autorizado o Administrador Plus.</p>}
        <div className="studio-entry-links">
          {mode === 'login' ? <>
            <button disabled={loading} type="button" onClick={() => switchMode('register')}>Crear cuenta</button>
            <button disabled={loading} type="button" onClick={() => switchMode('forgot')}>Olvidé mi contraseña</button>
          </> : <button disabled={loading} type="button" onClick={() => switchMode('login')}>Volver al inicio de sesión</button>}
          {mode === 'verify' && <button disabled={loading} type="button" onClick={() => void run(async () => {
            await api('/identity/resend-verification', {email}); setNotice('Solicitud de reenvío recibida.');
          })}>Reenviar código</button>}
        </div>
      </>}
    </div>
  </main>;
}
