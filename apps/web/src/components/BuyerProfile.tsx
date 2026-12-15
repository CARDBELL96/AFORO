import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { GENRES } from '../data/events';
import { coreRequest, identityEnabled } from '../lib/commerce/core-client';
import { accountPath } from '../lib/identity/context';
import { useSession, type Profile } from '../lib/identity/session';
import { useStore } from '../lib/store';
import { Link, navigate } from '../router';
import { Icon, type IconName } from './Icon';
import { TERRITORY_QUOTAS } from '../data/peru-territory';
import { PurchaseHistory, usePurchaseEntries } from './PurchaseHistory';
import '../styles/buyer-profile.css';

const cities = [...new Set(TERRITORY_QUOTAS.flatMap(unit => unit.cities.map(city => city.city)))].sort((a,b)=>a.localeCompare(b,'es'));
const viewIcons = { compras:'bag', preferencias:'filter', seguridad:'shield' } satisfies Record<string, IconName>;
const profilePath = '/cuenta/perfil';
const views = { perfil:'Mi perfil', compras:'Mis compras', preferencias:'Preferencias', seguridad:'Seguridad' };

export function BuyerProfile({ view }: {view: string | null}) {
  const auth = useSession();
  if (auth.profile) return <ProfileWorkspace key={auth.profile.id} profile={auth.profile} view={view} />;
  return <section className="buyer-account wrap">
    <h1>Mi perfil.</h1>
    {auth.loading ? <p role="status">Cargando perfil…</p> : identityEnabled
      ? <button className="btn btn--accent" onClick={() => auth.requireAccount()}>Iniciar sesión</button>
      : <p>Modo DEMO local. Conecta API Core para gestionar tu cuenta.</p>}
  </section>;
}

function ProfileWorkspace({ profile, view }: {profile: Profile; view: string | null}) {
  const auth = useSession();
  const { setTicketsOpen, saved, events } = useStore();
  const entries=usePurchaseEntries(profile);
  const nextEvents=new Set(events.filter(event=>Date.parse(event.startsAt)>Date.now()).map(event=>event.id));
  const nextTickets=entries?.filter(ticket=>nextEvents.has(ticket.eventId)&&!ticket.revoked&&!ticket.admittedAt).length;
  const purchases=entries&&new Set(entries.map(ticket=>ticket.orderId)).size;
  const heading=useRef<HTMLHeadingElement>(null);
  const fileInput=useRef<HTMLInputElement>(null);
  const cityListId=useId();
  const section = view === 'compras' || view === 'preferencias' || view === 'seguridad' ? view : 'perfil';
  const previousSection=useRef(section);
  const [pendingEmail, setPendingEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{error?: boolean; text: string}>();
  const [confirmation, setConfirmation] = useState<'logout' | 'revoke'>();
  const [photoName, setPhotoName] = useState('');
  const [profileDirty, setProfileDirty] = useState(false);
  const [preferencesDirty, setPreferencesDirty] = useState(false);
  const confirmationButton=useRef<HTMLButtonElement>(null);
  useEffect(()=>{if (confirmation) confirmationButton.current?.focus();},[confirmation]);
  useEffect(()=>{
    if (previousSection.current!==section) heading.current?.focus({preventScroll:true});
    previousSection.current=section;
    setProfileDirty(false);setPreferencesDirty(false);setPhotoName('');
  },[section]);
  const preferenceNames=GENRES.filter(genre=>profile.genres?.includes(genre.id)).map(genre=>genre.label);
  function profileChanged(form: HTMLFormElement) {
    const data=new FormData(form);
    const photo=data.get('photo');
    setProfileDirty(Boolean((photo instanceof File&&photo.size) || data.has('removePhoto') ||
      String(data.get('name')).trim()!==profile.name || data.get('phone')!==(profile.phone??'') ||
      String(data.get('city')).trim()!==(profile.city??'')));
  }

  async function run(work: () => Promise<void>, message?: string) {
    if (busy) return;
    setBusy(true);
    setFeedback(undefined);
    try {
      await work();
      if (message) setFeedback({text:message});
    } catch (error) {
      setFeedback({error:true,text:error instanceof Error ? error.message : 'No se pudo completar la operación.'});
    } finally {
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>, work: (data: FormData, form: HTMLFormElement) => Promise<void>, message?: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void run(() => work(data, form), message);
  }

  const initials = profile.name.trim().split(/\s+/).slice(0, 2).map(part => [...part][0]).join('');
  const clear = () => { setFeedback(undefined); setConfirmation(undefined); };
  const changePassword = () => {
    auth.setProfile(null);
    navigate('/cuenta/ingresar?clave=actualizada', {replace:true});
  };

  return <div className="buyer-account wrap">
    <aside className="buyer-account__sidebar">
      <nav aria-label="Mi cuenta">
        <Link to={profilePath} aria-current={section === 'perfil' ? 'page' : undefined} onClick={clear}><Icon name="user" size={18}/>Mi perfil</Link>
        <button type="button" onClick={() => setTicketsOpen(true)}><Icon name="ticket" size={18}/>Mis entradas</button>
        <Link to="/eventos?guardados=1"><Icon name="heart" size={18}/>Guardados</Link>
        {(['compras','preferencias','seguridad'] as const).map(item => <Link key={item}
          to={profilePath+'?vista='+item} aria-current={section === item ? 'page' : undefined} onClick={clear}><Icon name={viewIcons[item]} size={18}/>{views[item]}</Link>)}
      </nav>
      <button className="buyer-account__logout" type="button" disabled={busy} onClick={() => setConfirmation('logout')}><Icon name="arrow-left" size={18}/>Cerrar sesión</button>
    </aside>
    <section className="buyer-account__body" aria-labelledby="buyer-heading" aria-busy={busy}>
      <header className="buyer-account__hero">
        <div className="buyer-account__hero-person">
          <div className="buyer-account__portrait">
            <span className="buyer-account__avatar" aria-hidden="true">{profile.avatar ? <img src={profile.avatar} alt="" /> : initials}</span>
            {section==='perfil' && <button type="button" className="buyer-account__camera" aria-label="Cambiar fotografía"
              disabled={busy} onClick={()=>fileInput.current?.click()}><Icon name="camera" size={17}/></button>}
          </div>
          <div>
            <h1 id="buyer-heading" ref={heading} tabIndex={-1}>{views[section]}.</h1>
            <p className="buyer-account__name">{profile.name}</p>
            <div className="buyer-account__meta">
              {profile.city && <span><Icon name="pin" size={15}/>{profile.city}</span>}
              <span data-verified={profile.verified}><Icon name={profile.verified?'check':'shield'} size={15}/>
                {profile.verified?'Correo verificado':'Correo por verificar'}</span>
            </div>
            {preferenceNames.length>0 && <p className="buyer-account__genres">{preferenceNames.join(' · ')}</p>}
          </div>
        </div>
        {section==='perfil' && <nav className="buyer-account__activity" aria-label="Actividad de la cuenta">
          <button type="button" onClick={()=>setTicketsOpen(true)}><strong>{nextTickets??'—'}</strong>Próximas entradas</button>
          <Link to={profilePath+'?vista=compras'}><strong>{purchases??'—'}</strong>Compras</Link>
          <Link to="/eventos?guardados=1"><strong>{saved.size}</strong>Guardados</Link>
        </nav>}
      </header>
      {busy && <p role="status">Procesando…</p>}
      {feedback && <p role={feedback.error ? 'alert' : 'status'} className={feedback.error ? 'account-error' : 'account-status'}>{feedback.text}</p>}
      {confirmation && <div className="buyer-account__confirmation">
        <p>{confirmation === 'logout' ? '¿Quieres cerrar esta sesión?' : '¿Quieres cerrar las sesiones de tus otros dispositivos?'}</p>
        <button ref={confirmationButton} type="button" className="btn btn--accent" disabled={busy} onClick={() => void run(async () => {
          if (confirmation === 'logout') { await auth.logout(); navigate('/'); }
          else await coreRequest('/identity/revoke-other-sessions', {});
          setConfirmation(undefined);
        }, confirmation === 'revoke' ? 'Cerramos las otras sesiones.' : undefined)}>Confirmar</button>
        <button type="button" className="btn btn--outline" disabled={busy} onClick={() => setConfirmation(undefined)}>Cancelar</button>
      </div>}
      {section === 'perfil' && <>
        <form className="account-form buyer-account__edit" onChange={event=>profileChanged(event.currentTarget)} onSubmit={event => submit(event, async (data, form) => {
          const photo = data.get('photo');
          const avatar = photo instanceof File && photo.size ? await prepareAvatar(photo) : data.has('removePhoto') ? null : undefined;
          auth.setProfile(await coreRequest<Profile>('/identity/profile', {
            name:data.get('name'), phone:data.get('phone') || null, city:String(data.get('city')).trim() || null, avatar,
          }));
          const photoInput = form.elements.namedItem('photo') as HTMLInputElement;
          photoInput.value = '';
          setPhotoName('');
          setProfileDirty(false);
        }, 'Guardamos tu información personal.')}>
          <h2>Información personal</h2>
          <fieldset disabled={busy}>
            <label>Nombre completo<input name="name" autoComplete="name" required maxLength={100} defaultValue={profile.name} /></label>
            <label>Correo electrónico<input type="email" readOnly value={profile.email} /></label>
            <div className="buyer-account__email buyer-account__wide">
              <span>{profile.verified ? 'Correo verificado' : 'Correo pendiente de verificación'}</span>
              {!profile.verified && <Link to={accountPath('verificar',profilePath)}>Verificar</Link>}
              <Link to={profilePath+'?vista=seguridad'} onClick={clear}>Cambiar correo</Link>
            </div>
            <label>Teléfono<input name="phone" type="tel" autoComplete="tel" placeholder="+51912345678"
              pattern={'\\+[1-9][0-9]{7,14}'} defaultValue={profile.phone} /></label>
            <label>Ciudad de residencia<input name="city" list={cityListId} autoComplete="address-level2" maxLength={100} defaultValue={profile.city} /><datalist id={cityListId}>{cities.map(city=><option key={city} value={city}/>)}</datalist></label>
            <label className="buyer-account__photo buyer-account__wide">Fotografía de perfil
              <input ref={fileInput} name="photo" type="file" accept="image/jpeg,image/png,image/webp"
                onChange={event => setPhotoName(event.target.files?.[0]?.name ?? '')} />
              <span aria-hidden="true">{photoName || 'Seleccionar imagen'}</span>
            </label>
            {profile.avatar && <label className="account-consent"><input name="removePhoto" type="checkbox" />Retirar fotografía</label>}
            {profileDirty && <div className="buyer-account__actions buyer-account__wide">
              <button className="btn btn--outline" type="button" onClick={event=>{event.currentTarget.form?.reset();setProfileDirty(false);setPhotoName('');}}>Cancelar edición</button>
              <button className="btn btn--accent" type="submit">Guardar cambios</button>
            </div>}
          </fieldset>
        </form>
      </>}
      {section === 'compras' && <PurchaseHistory profile={profile} entries={entries} />}
      {section === 'preferencias' && <form className="account-form" onChange={event=>{
        const chosen=new FormData(event.currentTarget).getAll('genres');
        setPreferencesDirty(chosen.length!==(profile.genres?.length??0) || chosen.some(genre=>!profile.genres?.includes(String(genre))));
      }} onSubmit={event => submit(event, async data => {
        auth.setProfile(await coreRequest<Profile>('/identity/profile', {
          genres:data.getAll('genres'),
        }));
        setPreferencesDirty(false);
      }, 'Guardamos tus preferencias musicales.')}>
        <fieldset disabled={busy}>
          <legend>Géneros que te interesan</legend>
          {GENRES.map(genre => <label key={genre.id} className="account-consent">
            <input type="checkbox" name="genres" value={genre.id} defaultChecked={profile.genres?.includes(genre.id)} />{genre.label}
          </label>)}
          {preferencesDirty && <div className="buyer-account__actions">
            <button className="btn btn--outline" type="button" onClick={event=>{event.currentTarget.form?.reset();setPreferencesDirty(false);}}>Cancelar edición</button>
            <button className="btn btn--accent" type="submit">Guardar preferencias</button>
          </div>}
        </fieldset>
      </form>}
      {section === 'seguridad' && <>
        <form className="account-form" onSubmit={event => submit(event, async (data, form) => {
          await coreRequest('/identity/request-email-change', Object.fromEntries(data));
          setPendingEmail(String(data.get('email')));
          form.reset();
        }, 'Si el envío está disponible, recibirás un código en el correo nuevo. Vence en 10 minutos.')}>
          <h2>Cambiar correo</h2>
          <fieldset disabled={busy}>
            <label>Nuevo correo<input name="email" type="email" required maxLength={254} /></label>
            <label>Contraseña actual<input name="currentPassword" type="password" autoComplete="current-password" required /></label>
            <button className="btn btn--outline" type="submit">Enviar código</button>
          </fieldset>
        </form>
        <form className="account-form" onSubmit={event => submit(event, async (data, form) => {
          auth.setProfile(await coreRequest<Profile>('/identity/confirm-email-change', Object.fromEntries(data)));
          setPendingEmail('');
          form.reset();
        }, 'Actualizamos y verificamos tu correo. Cerramos las otras sesiones.')}>
          <fieldset disabled={busy}>
            <label>{pendingEmail ? 'Código enviado a '+pendingEmail : 'Código del correo nuevo'}
              <input name="code" inputMode="numeric" autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6} /></label>
            <button className="btn btn--outline" type="submit">Confirmar correo</button>
          </fieldset>
        </form>
        <form className="account-form" onSubmit={event => submit(event, async data => {
          await coreRequest('/identity/change-password', Object.fromEntries(data));
          changePassword();
        })}>
          <h2>Cambiar contraseña</h2>
          <p>Al guardar, cerrarás todas tus sesiones. La contraseña nueva debe tener al menos 12 caracteres.</p>
          <fieldset disabled={busy}>
            <label>Contraseña actual<input name="currentPassword" type="password" autoComplete="current-password" required /></label>
            <label>Nueva contraseña<input name="password" type="password" autoComplete="new-password" required minLength={12} /></label>
            <button className="btn btn--accent" type="submit">Actualizar contraseña</button>
          </fieldset>
        </form>
        <section className="buyer-account__sessions">
          <h2>Sesiones</h2>
          <button type="button" className="btn btn--outline" disabled={busy} onClick={() => void run(async () => {
            auth.setProfile(await coreRequest<Profile>('/identity/renew', {}));
          }, 'Renovamos esta sesión.')}>Renovar esta sesión</button>
          <button type="button" className="btn btn--outline" disabled={busy}
            onClick={() => {setConfirmation('revoke'); document.getElementById('buyer-heading')?.scrollIntoView();}}>Cerrar otras sesiones</button>
        </section>
      </>}
    </section>
  </div>;
}

async function prepareAvatar(file: File) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 5_000_000)
    throw new Error('Selecciona una imagen JPEG, PNG o WebP de hasta 5 MB.');
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 192;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No pudimos preparar la fotografía.');
    const size = Math.min(bitmap.width, bitmap.height);
    context.drawImage(bitmap, (bitmap.width-size)/2, (bitmap.height-size)/2, size, size, 0, 0, 192, 192);
    return canvas.toDataURL('image/jpeg', .78);
  } finally { bitmap.close(); }
}
