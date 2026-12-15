import { Suspense, lazy, useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, ArrowUpRight, Building2, Plus, ScanLine, Search, ShieldCheck, UserRound } from 'lucide-react';
import { api, CoreRequestError, loadWorkspace, StudioOrganization, type Organization } from './core';
import type { GlobalOverview } from './pages/AdminOverview';
import { PrivateSessionCache, adminOverviewCache } from './lib/admin-cache';
import { initialsFor } from './components/AccountMenu';
import { StudioProgressBar } from './components/StudioProgressBar';
import { AforoBrandLockup } from './components/AforoBrand';
import { StudioSectionSkeleton } from './components/StudioSectionSkeleton';
import './workspace.css';

const App = lazy(() => import('./App'));
const AdminOverview = lazy(() => import('./pages/AdminOverview'));
const workspaceCache = new PrivateSessionCache<Awaited<ReturnType<typeof loadWorkspace>>>(30_000);

function lastOrgStorageKey(email: string) {
  return `aforo-studio-last-org:${email.trim().toLowerCase()}`;
}

function readLastOrgId(email: string): string {
  if (!email) return '';
  try {
    return localStorage.getItem(lastOrgStorageKey(email)) ?? '';
  } catch {
    return '';
  }
}

function writeLastOrgId(email: string, orgId: string) {
  if (!email || !orgId) return;
  try {
    localStorage.setItem(lastOrgStorageKey(email), orgId);
  } catch {
    // storage unavailable
  }
}

type Mode = 'login' | 'register' | 'verify' | 'forgot' | 'changePassword';
type Workspace = Awaited<ReturnType<typeof loadWorkspace>>;
type Profile = { email: string; verified: boolean; administrativelyActivated?: boolean; mustChangePassword?: boolean; name: string; phone?: string; avatar?: string };
type Member = { id:string; name:string; email:string; role:'ORGANIZER'|'GATE_OPERATOR'; suspended:boolean; revoked:boolean };
const memberStatus=(member:Member)=>member.revoked?'Revocado':member.suspended?'Suspendido':'Activo';

const titles: Record<Mode, string> = {
  login: 'Inicia sesión', register: 'Crea tu cuenta', verify: 'Verifica tu correo', forgot: 'Recupera tu acceso', changePassword: 'Cambia tu contraseña temporal',
};

export default function CoreWorkspace() {
  const [restoring,setRestoring]=useState(true);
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
  const [showCreateOrg, setShowCreateOrg] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [admin,setAdmin]=useState<GlobalOverview>();
  const [adminView,setAdminView]=useState(true);
  const refreshAbortRef = useRef<AbortController | null>(null);
  const activeEmailRef = useRef('');

  useEffect(() => {
    activeEmailRef.current = email;
  }, [email]);

  useEffect(() => () => {
    refreshAbortRef.current?.abort();
  }, []);

  const refresh = async (force = false, sessionEmail?: string) => {
    refreshAbortRef.current?.abort();
    const controller = new AbortController();
    refreshAbortRef.current = controller;
    const scopeKey = `${((sessionEmail ?? activeEmailRef.current) || 'anonymous').toLowerCase()}:admin-plus`;
    if (force) adminOverviewCache.invalidate(scopeKey);
    try{
      const { data } = await adminOverviewCache.read(
        scopeKey,
        signal => api<GlobalOverview>('/studio/admin/overview', undefined, { signal }),
        { force, signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      setAdmin(data as GlobalOverview);
      setAdminView(true);
      setOrganizations([]);
    }catch(reason){
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      if(reason instanceof CoreRequestError&&reason.status===401){
        adminOverviewCache.clear();
        workspaceCache.clear();
        leave();
        setAdmin(undefined);
        setOrganizations(undefined);
        setProfile(undefined);
        switchMode('login');
        return;
      }
      if(!(reason instanceof CoreRequestError)||reason.status!==403)throw reason;
      adminOverviewCache.invalidate(scopeKey);
      setAdmin(undefined);
      setOrganizations((await api<Organization[]>('/studio/organizations', undefined, { signal: controller.signal })).filter(org=>org.role==='ORGANIZER'));
    }
  };

  useEffect(() => {
    if(invite)history.replaceState(null,'',location.pathname+location.search);
    const controller = new AbortController();
    void api<Profile>('/identity/profile', undefined, { signal: controller.signal }).then(profile => {
      if (controller.signal.aborted) return;
      activeEmailRef.current = profile.email;
      setEmail(profile.email);
      setAccountName(profile.name);
      setAccountAvatar(profile.avatar);
      if (profile.mustChangePassword) { setMode('changePassword'); return; }
      if (profile.verified || profile.administrativelyActivated) return refresh(false, profile.email);
      setMode('verify');
    }).catch(() => undefined).finally(()=>{if(!controller.signal.aborted)setRestoring(false)});
    return () => controller.abort();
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
      adminOverviewCache.clear();
      workspaceCache.clear();
      activeEmailRef.current = next.email;
      setEmail(next.email);
      setAccountName(next.name);
      setAccountAvatar(next.avatar);
      if (next.verified || next.administrativelyActivated) await refresh(true, next.email);
      else switchMode('verify');
    } else if (mode === 'verify') {
      await api('/identity/verify-email', {...input, email});
      await refresh(true, email);
    } else {
      const profile = await api<Profile>('/identity/login', input);
      adminOverviewCache.clear();
      workspaceCache.clear();
      activeEmailRef.current = profile.email;
      setEmail(profile.email);
      setAccountName(profile.name);
      setAccountAvatar(profile.avatar);
      if (profile.mustChangePassword) {
        switchMode('changePassword');
        setNotice('Por seguridad, define una contraseña personal (mínimo 12 caracteres) antes de acceder.');
      } else if (profile.verified || profile.administrativelyActivated) await refresh(true, profile.email);
      else switchMode('verify');
    }
  }

  async function open(org: Organization) {
    const cacheKey = `${(activeEmailRef.current || 'anonymous').toLowerCase()}:${org.id}:${org.role}`;
    const { data } = await workspaceCache.read(cacheKey, signal => loadWorkspace(org.id,signal));
    writeLastOrgId(activeEmailRef.current, org.id);
    setWorkspace(data);
    setSelected(org);
    setEventId('');
  }

  function leave() {
    workspaceCache.clear();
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
    refreshAbortRef.current?.abort();
    adminOverviewCache.clear();
    workspaceCache.clear();
    await api('/identity/logout', {});
    leave();
    setOrganizations(undefined);
    setAdmin(undefined);
    setProfile(undefined);
    setAccountAvatar(undefined);
    setAccountName('');
    setEmail('');
    activeEmailRef.current = '';
    setOrganizationQuery('');
    setShowCreateOrg(false);
    switchMode('login');
    setNotice(message);
  }

  const workspaceFallback = (
    <main className="studio-hub-shell" aria-busy="true" aria-label="Cargando espacio de trabajo">
      <StudioProgressBar active tone={admin && adminView ? 'lime' : 'coral'} label="Cargando espacio de trabajo" />
      <div className="studio-hub-card-wrap">
        <StudioSectionSkeleton kind="cards" />
      </div>
    </main>
  );

  if(admin&&adminView)return <Suspense fallback={workspaceFallback}><AdminOverview data={admin} name={accountName} email={email} avatar={accountAvatar} busy={loading} error={error}
    refresh={()=>void run(()=>refresh(true))}
    switchAccount={()=>void run(()=>signOut('Inicia sesión con otra cuenta.'))}
    exit={()=>void run(()=>signOut('Sesión cerrada correctamente.'))}
    profile={()=>void run(async()=>{setProfile(await api<Profile>('/identity/profile'));setAdminView(false);})}/></Suspense>;
  if (selected && workspace && !team) return <StudioOrganization.Provider value={selected}>
    <Suspense fallback={workspaceFallback}><App key={selected.id} organizationCore={selected} initialWorkspace={workspace} leaveWorkspace={leave}
      openTeam={() => { location.hash = 'operaciones/equipo'; }}
      openProfile={() => {leave();void run(async () => setProfile(await api<Profile>('/identity/profile')));}}
      accountName={accountName}
      accountEmail={email}
      accountAvatar={accountAvatar}
      switchAccount={() => {leave();void run(() => signOut('Inicia sesión con otra cuenta.'));}}
      signOut={() => {leave();void run(() => signOut('Sesión cerrada correctamente.'));}} /></Suspense>
  </StudioOrganization.Provider>;

  const published = workspace?.events.filter(event => event.publishedEventId) ?? [];
  const sectors = published.find(event => event.id === eventId)?.sectors ?? [];
  const filteredMembers=members.filter(member=>
    (!statusFilter || memberStatus(member)===statusFilter) &&
    (member.name+' '+member.email).toLocaleLowerCase().includes(memberQuery.trim().toLocaleLowerCase()));

  const firstName = (accountName || '').trim().split(/\s+/)[0] || (email ? email.split('@')[0] : 'organizador');
  const lastOrgId = organizations ? readLastOrgId(email) : '';
  const validLastOrgId = organizations?.some(org => org.id === lastOrgId && org.role === 'ORGANIZER') ? lastOrgId : '';
  const sortedOrganizations = organizations
    ? [...organizations].sort((a, b) => (a.id === validLastOrgId ? -1 : b.id === validLastOrgId ? 1 : a.name.localeCompare(b.name, 'es')))
    : [];
  const filteredOrganizations = sortedOrganizations.filter(org =>
    org.name.toLocaleLowerCase().includes(organizationQuery.trim().toLocaleLowerCase()),
  );

  if (organizations && !team) {
    return (
      <main className={`studio-hub-shell${admin ? ' is-admin-hub' : ''}`}>
        <StudioProgressBar active={loading} tone={admin ? 'lime' : 'coral'} label="Procesando espacio de trabajo" />
        <div className="studio-hub">
          <header className="studio-hub-header">
            <div className="studio-hub-brand">
              <AforoBrandLockup variant={admin ? 'plus' : 'studio'} size={30} loading={loading} />
              {admin && (
                <span className="studio-hub-role-pill">
                  <ShieldCheck size={13} aria-hidden="true" /> Administrador Plus
                </span>
              )}
            </div>
            <button
              type="button"
              className="studio-hub-avatar-btn"
              aria-label={profile ? 'Cerrar mi perfil' : 'Abrir mi perfil'}
              aria-expanded={Boolean(profile)}
              disabled={loading}
              onClick={() => void run(async () => {
                setProfile(profile ? undefined : await api<Profile>('/identity/profile'));
              })}
            >
              {accountAvatar ? <img src={accountAvatar} alt="" /> : initialsFor(accountName, email)}
            </button>
          </header>

          {error && <p className="studio-alert" role="alert">{error}</p>}
          {notice && <p className="studio-notice" role="status">{notice}</p>}

          <section className="studio-hub-welcome">
            <p className="studio-hub-kicker">{admin ? 'Consola y espacios de trabajo' : 'Tu espacio de trabajo'}</p>
            <h1>Bienvenido, {firstName}.</h1>
            <p className="studio-hub-lead">
              {admin
                ? 'Accede a tu consola global de Administrador Plus o gestiona tus organizaciones asignadas.'
                : 'Selecciona una organización para continuar gestionando tus eventos.'}
            </p>
            <div className="studio-hub-top-actions">
              {admin && (
                <button type="button" className="studio-hub-admin-btn" onClick={() => setAdminView(true)}>
                  <ShieldCheck size={16} aria-hidden="true" /> Volver a Administrador Plus
                </button>
              )}
              {invite && (
                <button
                  type="button"
                  className="primary"
                  disabled={loading}
                  onClick={() => void run(async () => {
                    await api('/studio/team/invitations/accept', { token: invite });
                    setInvite('');
                    await refresh(true, email);
                    setNotice('Invitación aceptada. Si recibiste un rol de operador, inicia sesión en AFORO Access.');
                  })}
                >
                  Aceptar invitación pendiente
                </button>
              )}
            </div>
          </section>

          {profile && (
            <section className="studio-hub-profile" aria-label="Mi perfil">
              <div className="studio-hub-profile-head">
                <div className="studio-hub-profile-id">
                  {profile.avatar
                    ? <img className="studio-avatar" src={profile.avatar} alt="Fotografía del perfil" />
                    : <span className="studio-hub-avatar-lg" aria-hidden="true">{initialsFor(profile.name, profile.email)}</span>}
                  <div>
                    <strong>{profile.name}</strong>
                    <span>{profile.email}</span>
                  </div>
                </div>
                <button type="button" className="secondary" onClick={() => setProfile(undefined)}>Cerrar perfil</button>
              </div>
              <div className="studio-hub-profile-forms">
                <form onSubmit={event => submit(event, async input => {
                  const file = input.photo;
                  let avatar: string | null | undefined = input.removePhoto ? null : undefined;
                  if (file instanceof File && file.size) {
                    if (file.size > 48_000 || file.type !== 'image/jpeg') throw new Error('Selecciona una imagen JPEG de hasta 48 KB.');
                    avatar = await new Promise<string>((resolve, reject) => {
                      const reader = new FileReader();
                      reader.onload = () => resolve(String(reader.result));
                      reader.onerror = () => reject(new Error('No se pudo leer la fotografía.'));
                      reader.readAsDataURL(file);
                    });
                  }
                  const updated = await api<Profile>('/identity/profile', { name: input.name, phone: input.phone || null, avatar });
                  setProfile(updated);
                  setAccountName(updated.name);
                  setAccountAvatar(updated.avatar);
                  setNotice('Perfil actualizado.');
                })}>
                  <h3>Información de perfil</h3>
                  <label>Nombre y apellidos<input name="name" defaultValue={profile.name} required maxLength={100} /></label>
                  <label>Teléfono internacional<input name="phone" type="tel" defaultValue={profile.phone} placeholder="+51900000000" /></label>
                  <label>Fotografía JPEG · hasta 48 KB<input name="photo" type="file" accept="image/jpeg" /></label>
                  {profile.avatar && <label className="studio-hub-check"><input name="removePhoto" type="checkbox" />Retirar fotografía</label>}
                  <button className="primary" disabled={loading}>Guardar perfil</button>
                </form>
                <form onSubmit={event => submit(event, async input => {
                  await api('/identity/change-password', input);
                  adminOverviewCache.clear();
                  workspaceCache.clear();
                  setProfile(undefined);
                  setAccountAvatar(undefined);
                  setOrganizations(undefined);
                  switchMode('login');
                  setNotice('Contraseña actualizada. Inicia sesión de nuevo.');
                })}>
                  <h3>Cambiar contraseña</h3>
                  <label>Contraseña actual<input name="currentPassword" type="password" autoComplete="current-password" required /></label>
                  <label>Contraseña nueva (mínimo 12 caracteres)<input name="password" type="password" autoComplete="new-password" minLength={12} required /></label>
                  <button className="secondary" disabled={loading}>Actualizar contraseña</button>
                </form>
              </div>
            </section>
          )}

          {organizations.length > 3 && (
            <div className="studio-hub-search">
              <Search size={15} aria-hidden="true" />
              <input
                type="search"
                aria-label="Buscar organización"
                placeholder="Buscar espacio de trabajo…"
                value={organizationQuery}
                onChange={event => setOrganizationQuery(event.target.value)}
              />
            </div>
          )}

          <section className="studio-hub-list" aria-label="Organizaciones disponibles">
            {filteredOrganizations.length ? (
              filteredOrganizations.map(org => {
                const isRecent = org.id === validLastOrgId;
                return (
                  <article className={`studio-hub-org-card${isRecent ? ' is-recent' : ''}`} key={org.id}>
                    <div className="studio-hub-org-top">
                      <span className="studio-hub-org-icon" aria-hidden="true">
                        <Building2 size={20} />
                      </span>
                      <div className="studio-hub-org-copy">
                        <strong>{org.name}</strong>
                        <span>Organizador · Espacio de trabajo</span>
                      </div>
                      <ArrowUpRight size={16} className="studio-hub-org-cue" aria-hidden="true" />
                    </div>
                    <div className="studio-hub-org-foot">
                      <span className="studio-hub-org-status">
                        {isRecent ? 'Último espacio utilizado' : 'Organización activa'}
                      </span>
                      <div className="studio-hub-org-actions">
                        <button
                          type="button"
                          className="studio-hub-team-btn"
                          disabled={loading}
                          onClick={() => void run(() => openTeam(org))}
                        >
                          <ScanLine size={14} aria-hidden="true" /> Equipo
                        </button>
                        <button
                          type="button"
                          className="studio-hub-open-btn"
                          disabled={loading}
                          onMouseEnter={() => void import('./App')} onFocus={() => void import('./App')}
                          onClick={() => void run(() => open(org))}
                        >
                          Abrir espacio de trabajo
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="studio-hub-empty">
                <strong>{organizations.length ? 'No se encontraron organizaciones' : 'Aún no tienes organizaciones'}</strong>
                <span>{organizations.length ? 'Prueba con otro término de búsqueda.' : 'Crea una organización para comenzar a gestionar tus eventos.'}</span>
              </div>
            )}
          </section>

          {showCreateOrg ? (
            <form
              className="studio-hub-create-form"
              onSubmit={event => submit(event, async input => {
                await api('/studio/organizations', input);
                setShowCreateOrg(false);
                await refresh(true, email);
                setNotice('Organización creada correctamente.');
              })}
            >
              <label>
                Nombre de la nueva organización
                <input name="name" required maxLength={120} placeholder="Ej. Escena Ayacucho Producciones" autoFocus />
              </label>
              <div className="studio-hub-create-actions">
                <button type="button" className="secondary" disabled={loading} onClick={() => setShowCreateOrg(false)}>Cancelar</button>
                <button className="primary" disabled={loading}>Crear organización</button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              className="studio-hub-create-trigger"
              onClick={() => setShowCreateOrg(true)}
            >
              <Plus size={16} aria-hidden="true" /> Crear una organización
            </button>
          )}

          <footer className="studio-hub-footer">
            <button
              type="button"
              className="studio-hub-link-btn"
              disabled={loading}
              onClick={() => void run(async () => {
                setProfile(profile ? undefined : await api<Profile>('/identity/profile'));
              })}
            >
              <UserRound size={15} aria-hidden="true" /> {profile ? 'Ocultar perfil' : 'Mi perfil'}
            </button>
            <div className="studio-hub-footer-right">
              <button
                type="button"
                className="studio-hub-link-btn"
                disabled={loading}
                onClick={() => void run(() => signOut('Inicia sesión con otra cuenta.'))}
              >
                Cambiar cuenta
              </button>
              <button
                type="button"
                className="studio-hub-link-btn is-danger"
                disabled={loading}
                onClick={() => void run(() => signOut('Sesión cerrada correctamente.'))}
              >
                Cerrar sesión
              </button>
            </div>
          </footer>
        </div>
      </main>
    );
  }

  return <main key="authentication" className="studio-entry" aria-busy={restoring || loading}>
    <StudioProgressBar active={restoring || loading} tone="coral" label="Autenticando" />
    <aside className="studio-entry-brand">
      <AforoBrandLockup variant="studio" size={38} loading={restoring || loading} />
      <h1>Todo listo para abrir puertas.</h1>
      <p>El espacio de trabajo para organizaciones, eventos y operaciones de ingreso.</p>
    </aside>
    <div className="studio-entry-content" inert={restoring}>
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
