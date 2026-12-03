import { useEffect,useRef,useState,type FormEvent } from 'react';
import { Link,navigate,useRoute } from '../router';
import { coreRequest,identityEnabled,unverifiedBuyerMode } from '../lib/commerce/core-client';
import { accountPath,safeReturn,type AccountScreen } from '../lib/identity/context';
import { canOperateAsBuyer,useSession,type Profile } from '../lib/identity/session';
import { AuthLayout } from '../components/AuthLayout';
import { PasswordField } from '../components/PasswordField';
import { PurchaseHistory } from '../components/PurchaseHistory';
import '../styles/account.css';

export const accountTitles: Record<AccountScreen,string> = {
  ingresar:'Inicia sesión.',registro:'Crea tu cuenta.',verificar:'Verifica tu correo.',
  recuperar:'Recupera tu cuenta.',restablecer:'Cambia tu contraseña.',perfil:'Tu cuenta.',
};
export const accountCopy: Record<AccountScreen,string> = {
  ingresar:'Guarda eventos y encuentra tus entradas en un solo lugar.',
  registro:unverifiedBuyerMode
    ?'Crea tu cuenta de comprador con contraseña segura. En modo académico temporal puedes comprar sin código de verificación; el correo permanece sin verificar.'
    :'Usa un correo al que tengas acceso. Tendrás que verificarlo antes de reservar.',
  verificar:'Escribe el código de seis dígitos que recibiste. Vence en 10 minutos.',
  recuperar:'Si tu correo está asociado a una cuenta verificada, recibirás un enlace de recuperación.',
  restablecer:'Elige una contraseña de al menos 12 caracteres.',
  perfil:'Gestiona tu acceso a AFORO.',
};
const paths = { registro:'/identity/register',recuperar:'/identity/forgot-password',
  verificar:'/identity/verify-email',restablecer:'/identity/reset-password' } as const;

export function AccountPage({screen}:{screen:AccountScreen}) {
  const {search,hash}=useRoute();
  const query=new URLSearchParams(search);
  const destination=safeReturn(query.get('volver'));
  const verified=query.get('verificar')==='1';
  const auth=useSession();
  const purchases=screen==='perfil'&&query.get('vista')==='compras';
  const {requireAccount}=auth;
  useEffect(()=>{
    if (screen==='perfil' && identityEnabled && !auth.loading && !auth.profile) requireAccount();
  },[screen,auth.loading,auth.profile,requireAccount]);
  return <AuthLayout screen={screen} destination={destination} title={purchases?'Mis compras.':accountTitles[screen]}
    description={purchases?'Consulta tus compras simuladas en AFORO.':accountCopy[screen]}>
    <AccountForm screen={screen} destination={destination} verified={verified} hash={hash}
      purchases={purchases} onComplete={user=>auth.complete(user,destination,verified)} />
  </AuthLayout>;
}

export function AccountForm({screen,destination,verified=false,hash='',purchases=false,onComplete,onSwitch,isCurrent}: {
  screen:AccountScreen; destination?:string; verified?:boolean; hash?:string; purchases?:boolean;
  onComplete:(user:Profile)=>void; onSwitch?:(screen:AccountScreen)=>void; isCurrent?:()=>boolean;
}) {
  const auth=useSession();
  const mounted=useRef(true);
  const submitting=useRef(false);
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false;};},[]);
  const active=()=>mounted.current && (!isCurrent || isCurrent());
  const [email,setEmail]=useState(auth.profile?.email??'');
  const [resetToken]=useState(()=>new URLSearchParams(hash.slice(1)).get('token'));
  const [status,setStatus]=useState('');
  const [failure,setFailure]=useState('');
  const [busy,setBusy]=useState(false);
  const [done,setDone]=useState(false);
  const target=(next:AccountScreen)=>accountPath(next,destination,verified);
  useEffect(()=>{
    if (screen==='restablecer' && resetToken) window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search);
  },[screen,resetToken]);

  async function run(action:()=>Promise<void>) {
    if (submitting.current) return;
    submitting.current=true;setBusy(true);setFailure('');setStatus('');
    try {await action();}
    catch(error){if(active())setFailure(error instanceof Error?error.message:'No se pudo completar la solicitud.');}
    finally {submitting.current=false;if(active())setBusy(false);}
  }

  function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields=Object.fromEntries(new FormData(event.currentTarget));
    void run(async()=>{
      if (screen==='perfil') return;
      if (screen==='ingresar') {
        const user=await coreRequest<Profile>('/identity/login',fields);
        if(active())onComplete(user);
        return;
      }
      if (screen==='registro' && fields.acceptedTerms!=='on') return;
      delete fields.acceptedTerms;
      await coreRequest(paths[screen],screen==='restablecer'?{...fields,token:resetToken}:fields);
      if (!active()) return;
      if (screen==='registro') {
        try {
          const user=await coreRequest<Profile>('/identity/login',{email:fields.email,password:fields.password});
          if(active()) {
            if(canOperateAsBuyer(user)) { onComplete(user); return; }
            auth.setProfile(user);
          }
        }
        catch { /* La confirmación de registro sigue siendo genérica. */ }
      }
      if (screen==='verificar' && auth.profile) {
        const user=await coreRequest<Profile>('/identity/profile');
        if(active())onComplete(user);
        return;
      }
      if (!active()) return;
      if (screen==='restablecer') auth.setProfile(null);
      setDone(true);
      const notices = {
        registro:unverifiedBuyerMode
          ?'Si la cuenta ya existía o no pudo iniciarse automáticamente, inicia sesión con tu correo y contraseña.'
          :'Si el correo puede registrarse, recibirás un código de verificación.',
        verificar:'Correo verificado. Inicia sesión para continuar.',
        recuperar:'Si corresponde, recibirás un enlace. Revisa también el correo no deseado.',
        restablecer:'Contraseña actualizada. Inicia sesión con tu nueva contraseña.',
      };
      setStatus(notices[screen]);
    });
  }

  const action=(next:AccountScreen,label:string,className?:string)=>onSwitch
    ? <button type="button" className={className??'link-btn account-switch'} disabled={busy} onClick={()=>onSwitch(next)}>{label}</button>
    : <Link className={className} to={target(next)}>{label}</Link>;

  return <>
      {failure&&<p className="account-error" role="alert">{failure}</p>}
      {status&&<p className="account-status" role="status">{status}</p>}
      {!identityEnabled?<p role="status">Este entorno opera con el modo local de demostración.</p>
      :screen==='perfil'?auth.loading?<p role="status">Cargando perfil…</p>:auth.profile?
        purchases?<PurchaseHistory profile={auth.profile}/>:<div className="account-profile">
          <dl><dt>Nombre</dt><dd>{auth.profile.name}</dd><dt>Correo</dt><dd>{auth.profile.email}</dd>
            <dt>Estado</dt><dd>{auth.profile.verified?'Verificado':unverifiedBuyerMode?'Sin verificar (modo académico comprador)':'Pendiente de verificación'}</dd></dl>
          {!auth.profile.verified&&!unverifiedBuyerMode&&<Link className="btn btn--accent" to={target('verificar')}>Verificar correo</Link>}
          <button type="button" className="btn btn--outline" disabled={busy} onClick={()=>void run(async()=>{
            auth.setProfile(await coreRequest<Profile>('/identity/renew',{}));setStatus('Sesión renovada.');
          })}>Renovar sesión</button>
          <button type="button" className="btn btn--outline" disabled={busy} onClick={()=>void run(async()=>{
            await auth.logout();navigate('/');
          })}>Cerrar sesión</button>
        </div>:<button className="btn btn--accent" type="button" onClick={()=>auth.requireAccount()}>Iniciar sesión</button>
      :done?<div className="account-profile">
        {screen!=='recuperar'&&action(screen==='registro'&&!unverifiedBuyerMode?'verificar':'ingresar',
          screen==='registro'&&!unverifiedBuyerMode?'Ingresar código':'Iniciar sesión','btn btn--accent')}
        {screen==='registro'&&!unverifiedBuyerMode&&action('ingresar','Ya tengo cuenta')}
        </div>
      :screen==='restablecer'&&!resetToken?<Link className="btn btn--outline" to={target('recuperar')}>Solicitar un enlace</Link>
      :screen==='verificar'&&!auth.profile?action('ingresar','Iniciar sesión para verificar','btn btn--outline')
      :<form className="account-form" onSubmit={submit} aria-busy={busy}>
        <fieldset disabled={busy}>
          {screen==='registro'&&<label>Nombre<input name="name" autoComplete="name" required maxLength={100}/></label>}
          {screen!=='restablecer'&&<label>Correo electrónico<input name="email" type="email"
            autoComplete={screen==='ingresar'?'username':'email'}
            required maxLength={254} value={screen==='verificar'?auth.profile?.email??email:email}
            readOnly={screen==='verificar'&&Boolean(auth.profile)} onChange={event=>setEmail(event.target.value)}/></label>}
          {screen==='verificar'&&<label>Código de verificación<input name="code" inputMode="numeric"
            autoComplete="one-time-code" required pattern="[0-9]{6}" maxLength={6}/></label>}
          {(screen==='ingresar'||screen==='registro'||screen==='restablecer')&&<PasswordField creating={screen!=='ingresar'}/>}
          {screen==='registro'&&<label className="account-consent"><input type="checkbox" name="acceptedTerms" required />
            <span>Acepto los <Link to="/legal/terminos" newTab>términos y condiciones</Link> y la{' '}
              <Link to="/legal/privacidad" newTab>política de privacidad</Link>.</span></label>}
          <button type="submit" className="btn btn--accent">
            {busy && <span className="account-spinner" aria-hidden="true" />}
            {busy?'Procesando…':{
            ingresar:'Iniciar sesión',registro:'Crear cuenta',verificar:'Verificar correo',
            recuperar:'Enviar enlace',restablecer:'Actualizar contraseña',
          }[screen]}</button>
        </fieldset>
        {screen==='verificar'&&<button type="button" className="link-btn" disabled={busy || !(auth.profile?.email??email)} onClick={()=>void run(async()=>{
          await coreRequest('/identity/resend-verification',{email:auth.profile?.email??email});
          setStatus('Si el correo está pendiente, enviaremos otro código cuando esté disponible.');
        })}>Reenviar código</button>}
      </form>}
      {identityEnabled&&<nav className="account-links" aria-label="Opciones de cuenta">
        {screen==='ingresar'?<>{action('recuperar','Olvidé mi contraseña')}{action('registro','Crear una cuenta')}</>
          :screen!=='perfil'?action('ingresar','Volver a iniciar sesión'):null}
      </nav>}
  </>;
}
