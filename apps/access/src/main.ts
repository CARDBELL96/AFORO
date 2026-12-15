import './style.css';
import { accessHorizontalLogoHtml, accessMarkSvg } from './brand';
import { cameraConstraints, classifyScanError, createScanSession, looksLikeAforoToken, parseScanOutcome, type ScanAlert, type ScanOutcome } from './scan-session';

interface Assignment {id:string;gate:string;eventId:string;eventName?:string;sectorId:string}
interface PublishedEvent {id:string;title:string;startsOn:string;venue?:{name?:string;city?:string};images?:{cover?:string;banner?:string};sectors?:{id:string;name:string}[]}
interface Entry extends ScanOutcome {attemptId:string;scannedAt:string}
interface Detector {detect(image:HTMLVideoElement):Promise<{rawValue:string}[]>}
type DetectorConstructor = new (options:{formats:string[]})=>Detector;
const app=document.querySelector<HTMLElement>('#app')!;
// Trazos de Lucide, licencia ISC.
const icon=(path:string)=>`<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
const scanIcon=icon('<path d="M4 7V4h3m10 0h3v3m0 10v3h-3M7 20H4v-3M7 12h10"/>');
const historyIcon=icon('<path d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5m4-1v5l4 2"/>');
const profileIcon=icon('<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a4 4 0 0 1 4-4h8a4 4 0 0 1 4 4v2"/>');
app.innerHTML=`<header class="masthead"><div class="brand" id="access-brand">${accessHorizontalLogoHtml(32)}</div><p id="network" role="status"></p>
<details id="account-menu" hidden><summary aria-label="Menú de cuenta"><span class="account-badge"><img id="account-avatar" hidden alt=""><span id="account-initial" aria-hidden="true">A</span></span><span id="account-name"></span>${icon('<path d="m6 9 6 6 6-6"/>')}</summary>
<div><button type="button" id="account-profile">Mi perfil</button><button type="button" id="account-exit">Cambiar cuenta o cerrar sesión</button></div></details></header>
<div class="auth-shell" id="auth-shell"><aside class="auth-identity"><span class="auth-symbol">${accessMarkSvg(36)}</span><p class="eyebrow">aforo ACCESS</p><p class="auth-title">Control de ingreso.</p><p>Escaneo de entradas y operación de puertas.</p></aside><div class="auth-content">
<form id="login"><h1>Inicia sesión</h1><p>Acceso exclusivo para personal autorizado.</p><label>Correo<input name="email" type="email" required autocomplete="username"></label>
<label>Contraseña<input name="password" type="password" required autocomplete="current-password"></label><button>Iniciar sesión</button>
<button type="button" id="recovery-open" class="subtle">Olvidé mi contraseña</button></form>
<form id="recovery" hidden><h1>Recupera tu acceso</h1><p class="recovery-hint">Las cuentas administradas de AFORO Access pueden solicitar una contraseña provisional a su organizador o Administrador Plus.</p><label>Correo<input name="email" type="email" required autocomplete="email"></label>
<button>Enviar enlace</button><button type="button" id="recovery-close" class="subtle">Volver</button></form>
<form id="force-password" hidden><h1>Cambia tu contraseña temporal</h1><p>Tu cuenta tiene una contraseña temporal. Define una nueva contraseña personal (mínimo 12 caracteres) para operar AFORO Access.</p>
<label>Contraseña temporal actual<input name="currentPassword" type="password" required autocomplete="current-password"></label>
<label>Nueva contraseña<input name="password" type="password" required minlength="12" autocomplete="new-password"></label>
<button>Guardar nueva contraseña</button></form>
<output id="message" aria-live="polite"><span id="message-icon" aria-hidden="true"></span><span id="message-text"></span></output></div></div>
<section id="gate" hidden aria-label="Puesto de acceso">
<div class="gate-heading"><div><h1>Control de ingreso</h1><p id="gate-greeting" class="gate-greeting"></p></div><button type="button" id="sync-assignments" class="subtle">Actualizar asignaciones</button></div>
<section id="empty-gate" class="empty-gate card" hidden aria-live="polite">
  <span class="empty-gate-badge">AFORO ACCESS · PUESTO EN ESPERA</span>
  <h2 id="empty-greeting">Hola</h2>
  <p>Todavía no tienes eventos ni puertas asignados a tu cuenta.</p>
  <div class="empty-gate-metrics"><div><span>Eventos asignados</span><strong>0</strong></div><div><span>Puertas autorizadas</span><strong>0</strong></div><div><span>Estado de conexión</span><strong id="empty-network">Comprobando…</strong></div></div>
  <p class="empty-gate-hint">Solicita a tu organizador o Administrador Plus que te asigne un evento, sector y puerta desde AFORO Studio. Cuando la asignación esté lista, pulsa <strong>Actualizar asignaciones</strong>.</p>
  <div class="empty-gate-actions">
    <button type="button" id="empty-refresh">Actualizar asignaciones</button>
    <button type="button" id="empty-profile" class="subtle">Mi perfil</button>
    <button type="button" id="empty-logout" class="subtle">Cerrar sesión</button>
  </div>
</section>
<nav id="gate-tabs" class="tabs" aria-label="Puesto"><button data-tab="scan" aria-pressed="true">${scanIcon} Escanear</button><button data-tab="history" aria-pressed="false">${historyIcon} Historial</button><button data-tab="profile" aria-pressed="false">${profileIcon} Perfil</button></nav>
<div id="event-cards" class="assigned-cards" hidden aria-label="Eventos asignados"></div>
<div id="operator-grid" class="operator-grid">
<aside class="operator-context"><section class="card event-card" aria-labelledby="event-heading"><img id="event-photo" hidden alt=""><div class="event-body"><p class="eyebrow">Evento activo</p><h2 id="event-heading">Sin evento asignado</h2><p id="event-meta" hidden></p>
<div class="scope"><label>Evento<select id="event"></select></label><label>Puerta y sector<select id="assignment"></select></label></div></div></section>
<section class="card activity"><p class="eyebrow">Puesto seleccionado</p><strong id="admitted">—</strong><p>Ingresos confirmados</p><h2>Actividad reciente</h2><ul id="recent"></ul></section></aside>
<div class="workspace card"><div id="feedback-slot"></div>
<div id="scan-panel">
<div class="panel-heading scan-heading"><h2>${scanIcon} Escáner QR</h2><div>
<button id="camera">${scanIcon} Activar cámara</button><button id="stop" hidden>Detener cámara</button></div></div>
<div class="viewfinder"><video hidden playsinline muted></video><div class="frame" aria-hidden="true"></div>
<p id="camera-hint">Encuadra el QR de la entrada</p></div>
<label id="camera-choice" hidden>Cámara<select id="camera-device"></select></label>
<form id="scan"><label>Código de entrada<input name="token" required maxlength="2000" autocomplete="off"></label><button>Validar código</button></form></div>
<div id="history-panel" hidden><div class="panel-heading"><h2>Historial del puesto</h2><button id="refresh">Actualizar</button></div><p id="count" role="status"></p><ul id="history"></ul></div>
<div id="profile-panel" hidden><h2>Perfil</h2><p id="profile-detail" role="status"></p>
<img id="profile-avatar" hidden alt="Fotografía del perfil">
<div class="profile-forms"><form id="profile-edit" hidden><h3>Datos personales</h3><label>Nombre y apellidos<input name="name" required maxlength="100"></label>
<label>Teléfono internacional<input name="phone" type="tel" placeholder="+51900000000"></label>
<label>Fotografía JPEG · hasta 48 KB<input name="photo" type="file" accept="image/jpeg"></label>
<label id="remove-photo" hidden><input name="removePhoto" type="checkbox">Retirar fotografía</label><button>Guardar perfil</button></form>
<form id="password-edit"><h3>Seguridad</h3><label>Contraseña actual<input name="currentPassword" type="password" required autocomplete="current-password"></label>
<label>Contraseña nueva<input name="password" type="password" required minlength="12" autocomplete="new-password"></label><button>Cambiar contraseña</button></form></div>
<button id="logout" class="subtle">Cerrar sesión o cambiar cuenta</button></div></div></div></section>`;
const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const login=el<HTMLFormElement>('login'), scan=el<HTMLFormElement>('scan'), gate=el('gate');
const assignment=el<HTMLSelectElement>('assignment'), video=app.querySelector('video')!;
const events=el<HTMLSelectElement>('event');
let assignedRows:Assignment[]=[];
let published:PublishedEvent[]=[];
let coreState='pending';
const message=el<HTMLOutputElement>('message');
const tokenField=scan.elements.namedItem('token') as HTMLInputElement;
type Profile={name:string;email:string;phone?:string;avatar?:string;mustChangePassword?:boolean;verified?:boolean;administrativelyActivated?:boolean};
function showAvatar(value?:string){
  const photo=el<HTMLImageElement>('profile-avatar');
  const badge=el<HTMLImageElement>('account-avatar');
  if(value)photo.src=value;
  else photo.removeAttribute('src');
  if(value)badge.src=value;
  else badge.removeAttribute('src');
  photo.hidden=!value;
  badge.hidden=!value;
  el('account-initial').hidden=Boolean(value);
  el('remove-photo').hidden=!value;
}
let stream:MediaStream|undefined;
let generation=0;
let busy=false;
let feedback:AudioContext|undefined;
const scans=createScanSession(()=>crypto.randomUUID());
const devices=el<HTMLSelectElement>('camera-device');
class RequestError extends Error {constructor(public readonly code:string,message:string){super(message);}}
async function api<T>(path:string,data?:unknown) {
  try {
  const response=await fetch('/api/v1'+path,{credentials:'include',method:data===undefined?'GET':'POST',
    headers:data===undefined?{}:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data),
    signal:AbortSignal.timeout(8000)});
  const payload=await response.json();
  coreState=response.status>=500?'unavailable':'reachable';
  network();
  if(!response.ok) throw new RequestError(payload.error?.code??'API_ERROR',payload.error?.message??'Error de API Core.');
  return payload as T;
  } catch(error) {
    if(!(error instanceof RequestError)){coreState='unavailable';network();}
    throw error;
  }
}
let lastCameraCode='';
let lastCameraAt=0;
function announce(text:string,error=false){
  el('message-icon').textContent=error?'✕':text.includes('ACCESO AUTORIZADO')?'✓':'ⓘ';
  el('message-text').textContent=text;
  message.dataset.error=String(error);
  message.dataset.kind=error?'error':text.includes('ACCESO AUTORIZADO')?'success':'info';
  message.dataset.active='true';
}
function announceAlert(alert:ScanAlert){
  const text=el('message-text');
  text.replaceChildren();
  const title=document.createElement('strong');
  title.textContent=alert.title;
  const detail=document.createElement('span');
  detail.textContent=alert.detail;
  text.append(title,detail);
  if(alert.meta){
    const meta=document.createElement('small');
    meta.style.display='block';
    meta.style.marginTop='0.25rem';
    meta.textContent=alert.meta;
    text.append(meta);
  }
  el('message-icon').textContent=alert.kind==='success'?'✓':alert.kind==='error'?'✕':'ⓘ';
  message.dataset.error=String(alert.kind==='error');
  message.dataset.kind=alert.kind;
  message.dataset.active='true';
}
function report(error:unknown){announce(error instanceof RequestError?error.message:'Sin confirmación de API Core. Comprueba la conexión.',true);}
function enableAudio(){
  if(!window.AudioContext)return;
  feedback ??= new AudioContext();
  void feedback.resume().catch(()=>undefined);
}
function playOutcome(admitted:boolean){
  if(feedback?.state!=='running')return;
  const now=feedback.currentTime;
  const tones=admitted?[660,880]:[320,200];
  tones.forEach((freq,idx)=>{
    const start=now+idx*0.12;
    const tone=feedback!.createOscillator();
    const volume=feedback!.createGain();
    tone.type=admitted?'sine':'triangle';
    tone.frequency.value=freq;
    volume.gain.setValueAtTime(.085,start);
    volume.gain.exponentialRampToValueAtTime(.001,start+.13);
    tone.connect(volume).connect(feedback!.destination);
    tone.start(start);
    tone.stop(start+.13);
  });
}
function network(){
  const label=!navigator.onLine?'Sin red':coreState==='reachable'?'API Core conectado':coreState==='unavailable'?'API Core no disponible':'Comprobando API Core';
  el('network').textContent=label;
  el('network').dataset.online=String(navigator.onLine && coreState==='reachable');
  const emptyNet=document.getElementById('empty-network');
  if(emptyNet)emptyNet.textContent=label;
  updateControls();
}
window.addEventListener('online',network);
window.addEventListener('offline',network);
function updateControls(){
  const disabled=!navigator.onLine || !assignment.value || busy;
  el<HTMLButtonElement>('camera').disabled=disabled;
  tokenField.disabled=disabled;
  scan.querySelector('button')!.disabled=disabled;
  el<HTMLButtonElement>('logout').disabled=busy;
  el<HTMLButtonElement>('account-exit').disabled=busy;
}
network();
function selectEvent(){
  stop();
  const event=published.find(item=>item.id===events.value || item.id==='studio-'+events.value);
  renderEvent(event);
  assignment.replaceChildren(...assignedRows.filter(row=>row.eventId===events.value)
    .map(row=>new Option(row.gate+' · '+(event?.sectors?.find(sector=>sector.id===row.sectorId)?.name??row.sectorId),row.id)));
  finishSelection();
}
function renderEvent(event?:PublishedEvent){
  const photo=el<HTMLImageElement>('event-photo');
  const id=event?.images?.banner??event?.images?.cover;
  photo.hidden=true;
  photo.removeAttribute('src');
  if(id && /^[a-f0-9-]{36}$/i.test(id))photo.src='/api/v1/catalog/media?id='+encodeURIComponent(id);
  el('event-heading').textContent=event?.title || events.selectedOptions[0]?.text || 'Sin evento asignado';
  const meta=[event?.venue?.name,event?.venue?.city].filter(Boolean).join(' · ');
  el('event-meta').textContent=meta;
  el('event-meta').hidden=!meta;
}
function finishSelection(){
  events.disabled=!assignedRows.length;
  assignment.disabled=!assignedRows.length;
  el('history').replaceChildren();
  el('recent').replaceChildren();
  el('admitted').textContent='—';
  el('count').textContent=assignment.value?'Consultando historial…':'Sin puesto asignado';
  updateControls();
}
el<HTMLImageElement>('event-photo').onload=()=>{el('event-photo').hidden=false;};
el<HTMLImageElement>('event-photo').onerror=()=>{el('event-photo').hidden=true;};
async function assignments(){
  const profile=await api<Profile>('/identity/profile');
  if(profile.mustChangePassword){
    login.hidden=true;
    el('recovery').hidden=true;
    el('force-password').hidden=false;
    el('auth-shell').hidden=false;
    gate.hidden=true;
    el('force-password').after(message);
    announce('Debes cambiar tu contraseña temporal antes de continuar.');
    return;
  }
  const rows=await api<Assignment[]>('/gate/assignments');
  el('force-password').hidden=true;
  showAvatar(profile.avatar);
  el('account-name').textContent=profile.name;
  el('account-initial').textContent=profile.name.trim().charAt(0).toUpperCase() || 'A';
  const firstName=profile.name.trim().split(/\s+/)[0] || 'Operador';
  el('empty-greeting').textContent=`Hola, ${firstName}`;
  el('gate-greeting').textContent=rows.length
    ? `Hola, ${firstName} · ${new Set(rows.map(r=>r.eventId)).size} ${new Set(rows.map(r=>r.eventId)).size===1?'evento':'eventos'} · ${rows.length} ${rows.length===1?'puerta':'puertas'}`
    : `Hola, ${firstName} · Sin puestos asignados`;
  assignedRows=rows;
  const names=new Map(rows.map(row=>[row.eventId,row.eventName ?? row.eventId.slice(0,8)]));
  events.replaceChildren(...Array.from(names,([id,name])=>new Option(name,id)));
  selectEvent();
  login.hidden=true;
  el('auth-shell').hidden=true;
  el('account-menu').hidden=false;
  el('recovery').hidden=true;
  gate.hidden=false;
  const hasAssignments=rows.length>0;
  el('empty-gate').hidden=hasAssignments;
  el('operator-grid').hidden=!hasAssignments;
  el('event-cards').hidden=!hasAssignments;
  el('gate-tabs').hidden=!hasAssignments;
  if(hasAssignments)el('feedback-slot').append(message);
  void api<PublishedEvent[]>('/catalog/published').then(catalog=>{
    if (assignedRows!==rows || gate.hidden) return;
    published=catalog;
    const selected=published.find(item=>item.id===events.value || item.id==='studio-'+events.value);
    renderEvent(selected);
    for(const option of assignment.options){
      const row=rows.find(item=>item.id===option.value);
      if(row)option.textContent=row.gate+' · '+(selected?.sectors?.find(sector=>sector.id===row.sectorId)?.name??row.sectorId);
    }
    const cards=el('event-cards');
    cards.replaceChildren(...Array.from(names,([eventId,fallbackName])=>{
      const ev=published.find(item=>item.id===eventId || item.id==='studio-'+eventId);
      const evRows=rows.filter(r=>r.eventId===eventId);
      const btn=document.createElement('button');
      btn.type='button';
      btn.className='assigned-card';
      btn.setAttribute('aria-pressed',String(events.value===eventId));
      const title=document.createElement('strong');
      title.textContent=ev?.title || fallbackName;
      const meta=document.createElement('span');
      meta.textContent=[ev?.startsOn,ev?.venue?.name,`${evRows.length} ${evRows.length===1?'puerta':'puertas'}`].filter(Boolean).join(' · ');
      btn.append(title,meta);
      btn.onclick=()=>{
        events.value=eventId;
        selectEvent();
        for(const c of cards.querySelectorAll('button'))c.setAttribute('aria-pressed',String(c===btn));
        void history().catch(report);
      };
      return btn;
    }));
  }).catch(()=>undefined);
  if (hasAssignments) await history();
}
async function history(){
  const id=assignment.value;
  if(!id)return;
  const data=await api<{rows:Entry[];admitted:number}>('/gate/history',{assignmentId:id});
  if (assignment.value!==id)return;
  el('count').textContent='Ingresos confirmados: '+data.admitted;
  el('admitted').textContent=String(data.admitted);
  const render=(entry:Entry)=>{
    const li=document.createElement('li');
    const status=document.createElement('strong');
    status.textContent=entry.admitted?'Admitida':'Ya utilizada';
    status.dataset.admitted=String(entry.admitted);
    const detail=document.createElement('span');
    detail.textContent=new Date(entry.scannedAt).toLocaleTimeString()+' · '+entry.ticketId.slice(0,8);
    li.append(status,detail);
    return li;
  };
  for(const [id,rows] of [['history',data.rows],['recent',data.rows.slice(0,3)]] as const){
    const empty=document.createElement('li');
    empty.textContent='Todavía no hay actividad registrada.';
    el(id).replaceChildren(...(rows.length?rows.map(render):[empty]));
  }
}
async function validate(token:string){
  const trimmed=token.trim();
  if(busy || !assignment.value || !trimmed)return;
  if(!navigator.onLine){
    announceAlert(classifyScanError(undefined,false));
    navigator.vibrate?.([120,60,120]);
    playOutcome(false);
    return;
  }
  if(!looksLikeAforoToken(trimmed)){
    // Rechazo inmediato de QR ajenos (Yape/Plin, URLs, texto libre) sin abrir enlaces ni almacenar contenido ajeno
    announceAlert(classifyScanError('INVALID_TICKET',true));
    navigator.vibrate?.([120,60,120]);
    playOutcome(false);
    tokenField.value='';
    return;
  }
  const id=assignment.value;
  const pending=scans.begin(id,trimmed);
  if(!pending){
    announce('Reintenta primero el código pendiente para confirmar el resultado.',true);return;
  }
  busy=true;
  assignment.disabled=true;
  events.disabled=true;
  updateControls();
  announce('Verificando entrada con API Core…');
  try {
    const result=parseScanOutcome(await api<unknown>('/gate/scan',pending));
    scans.finish();
    const selectedAssignment=assignedRows.find(row=>row.id===id);
    const eventTitle=el('event-heading').textContent||'Evento';
    const sectorGate=assignment.selectedOptions[0]?.text||selectedAssignment?.gate||'';
    if(result.admitted){
      const time=new Date(result.admittedAt??Date.now()).toLocaleTimeString('es-PE');
      announceAlert({
        kind:'success',
        title:'ACCESO AUTORIZADO',
        detail:'Entrada canjeada correctamente.',
        meta:`${eventTitle} · ${sectorGate} · ${time}`,
      });
    }else{
      const firstTime=result.firstAdmittedAt?new Date(result.firstAdmittedAt).toLocaleString('es-PE'):'';
      const metaParts=[firstTime?`Primer ingreso: ${firstTime}`:'',result.firstGate?`Puerta: ${result.firstGate}`:''].filter(Boolean);
      announceAlert({
        kind:'error',
        title:'ENTRADA YA CANJEADA',
        detail:'Esta entrada ya fue canjeada.',
        meta:metaParts.join(' · ')||undefined,
      });
    }
    navigator.vibrate?.(result.admitted?90:[120,60,120]);
    playOutcome(result.admitted);
    tokenField.value='';
    void history().catch(()=>undefined);
  }catch(error){
    const code=error instanceof RequestError?error.code:undefined;
    scans.failure(code);
    announceAlert(classifyScanError(code,navigator.onLine));
    navigator.vibrate?.([120,60,120]);
    playOutcome(false);
  }finally{busy=false;assignment.disabled=false;events.disabled=false;updateControls();}
}
function stop(){
  generation++;
  stream?.getTracks().forEach(track=>track.stop());
  stream=undefined;video.srcObject=null;video.hidden=true;el('stop').hidden=true;el('camera-hint').hidden=false;
  el('camera').hidden=false;
}
async function camera(){
  const Barcode=(window as Window & {BarcodeDetector?:DetectorConstructor}).BarcodeDetector;
  if(!navigator.mediaDevices?.getUserMedia){
    announce('Escáner no disponible en este navegador. Introduce el código manualmente.',true);return;
  }
  stop();
  const current=generation;
  try{
    const media=await navigator.mediaDevices.getUserMedia(cameraConstraints(devices.value));
    if(current!==generation){media.getTracks().forEach(track=>track.stop());return;}
    stream=media;video.srcObject=media;video.hidden=false;el('stop').hidden=false;el('camera-hint').hidden=true;
    el('camera').hidden=true;
    await video.play();
    if(current!==generation)return;
    void navigator.mediaDevices.enumerateDevices().then(list=>{
      if(current!==generation)return;
      const cameras=list.filter(device=>device.kind==='videoinput' && device.deviceId);
      devices.replaceChildren(new Option('Automática',''),...cameras.map((device,index)=>new Option(device.label||`Cámara ${index+1}`,device.deviceId)));
      devices.value=media.getVideoTracks()[0]?.getSettings().deviceId??'';
      el('camera-choice').hidden=cameras.length<2;
    }).catch(()=>undefined);
    let reader:Detector|undefined;
    try {if(Barcode)reader=new Barcode({formats:['qr_code']});} catch { /* Fallback de software. */ }
    const canvas=document.createElement('canvas');
    const context=canvas.getContext('2d',{willReadFrequently:true});
    const decodeFrame=async()=>{
      if(reader) {
        try {return (await reader.detect(video))[0]?.rawValue;}
        catch {reader=undefined;}
      }
      if(!context || !video.videoWidth)return;
      const scale=Math.min(1,640/video.videoWidth);
      canvas.width=Math.round(video.videoWidth*scale);
      canvas.height=Math.round(video.videoHeight*scale);
      context.drawImage(video,0,0,canvas.width,canvas.height);
      const pixels=context.getImageData(0,0,canvas.width,canvas.height);
      const {default:decode}=await import('jsqr');
      return decode(pixels.data,pixels.width,pixels.height)?.data;
    };
    const frame=async()=>{
      if(current!==generation)return;
      try{
        const code=await decodeFrame();
        if(current!==generation)return;
        if(code){
          const now=Date.now();
          if(code===lastCameraCode && now-lastCameraAt<3500){
            window.setTimeout(()=>void frame(),250);
            return;
          }
          lastCameraCode=code;lastCameraAt=now;
          stop();tokenField.value=code;await validate(code);return;
        }
        window.setTimeout(()=>void frame(),100);
      }catch{stop();announce('No se pudo leer con la cámara. Puedes introducir el código.',true);}
    };
    void frame();
  }catch(error){
    if(current!==generation)return;
    stop();
    announce(error instanceof DOMException && error.name==='NotAllowedError'
      ?'Permiso de cámara denegado. Habilítalo en el navegador o introduce el código.'
      :'No se pudo abrir la cámara. Puedes introducir el código.',true);
  }
}
login.addEventListener('submit',event=>{
  event.preventDefault();
  const button=login.querySelector('button')!;
  button.disabled=true;
  button.textContent='Iniciando sesión…';
  void api('/identity/login',Object.fromEntries(new FormData(login))).then(()=>assignments()).catch(report)
    .finally(()=>{button.disabled=false;button.textContent='Iniciar sesión';});
});
const recovery=el<HTMLFormElement>('recovery');
el('recovery-open').onclick=()=>{
  login.hidden=true;
  recovery.hidden=false;
  recovery.querySelector('input')?.focus();
  recovery.after(message);
  delete message.dataset.active;
};
el('recovery-close').onclick=()=>{
  recovery.hidden=true;
  login.hidden=false;
  login.after(message);
  delete message.dataset.active;
  el('recovery-open').focus();
};
el<HTMLFormElement>('force-password').onsubmit=event=>{
  event.preventDefault();
  const form=event.currentTarget as HTMLFormElement;
  const button=form.querySelector('button')!;
  button.disabled=true;
  void api('/identity/change-password',Object.fromEntries(new FormData(form))).then(()=>{
    form.reset();
    form.hidden=true;
    login.hidden=false;
    login.after(message);
    announce('Contraseña actualizada. Inicia sesión con tu nueva contraseña.');
  }).catch(report).finally(()=>{button.disabled=false;});
};
recovery.onsubmit=event=>{
  event.preventDefault();
  const button=recovery.querySelector('button')!;
  button.disabled=true;
  void api('/identity/forgot-password',Object.fromEntries(new FormData(recovery))).then(()=>{
    announce('Si la cuenta está verificada, recibirás un enlace de recuperación.');
  }).catch(report).finally(()=>{button.disabled=false;});
};
scan.addEventListener('submit',event=>{event.preventDefault();enableAudio();void validate(tokenField.value.trim());});
events.onchange=()=>{selectEvent();void history().catch(report);};
assignment.onchange=()=>{stop();el('history').replaceChildren();el('recent').replaceChildren();el('admitted').textContent='—';el('count').textContent='Consultando historial…';void history().catch(report);};
for(const tab of gate.querySelectorAll<HTMLButtonElement>('[data-tab]')){
  tab.onclick=()=>{
    const selected=tab.dataset.tab!;
    gate.dataset.view=selected;
    delete message.dataset.active;
    if(selected!=='scan')stop();
    for(const name of ['scan','history','profile']){
      el(name+'-panel').hidden=name!==selected;
      gate.querySelector(`[data-tab="${name}"]`)?.setAttribute('aria-pressed',String(name===selected));
    }
    if(selected==='history')void history().catch(report);
    if(selected==='profile'){
      const detail=el('profile-detail');
      detail.textContent='Cargando perfil…';
      const form=el<HTMLFormElement>('profile-edit');
      form.hidden=true;
      void api<Profile>('/identity/profile').then(profile=>{
        detail.textContent=[profile.name,profile.email].filter(Boolean).join(' · ');
        (form.elements.namedItem('name') as HTMLInputElement).value=profile.name;
        (form.elements.namedItem('phone') as HTMLInputElement).value=profile.phone??'';
        form.hidden=false;
        showAvatar(profile.avatar);
      }).catch(error=>{detail.textContent='Perfil no disponible.';report(error);});
    }
  };
}
el('refresh').onclick=()=>void history().catch(report);
el('camera').onclick=()=>{enableAudio();void camera();};
devices.onchange=()=>void camera();
el('stop').onclick=stop;
function endSession(){
  stop();scans.finish();tokenField.value=''; login.reset();gate.hidden=true;login.hidden=false;
  el('auth-shell').hidden=false;
  assignedRows=[]; published=[];events.replaceChildren();selectEvent();el('profile-detail').textContent='';
  el('account-name').textContent='';
  gate.querySelector<HTMLButtonElement>('[data-tab="scan"]')?.click();
  el<HTMLFormElement>('profile-edit').reset();
  showAvatar();
  const menu=el<HTMLDetailsElement>('account-menu');
  menu.open=false;
  menu.hidden=true;
  el<HTMLFormElement>('password-edit').reset();
  login.after(message);
}
el('logout').onclick=()=>void api('/identity/logout',{}).then(()=>{
  endSession();
  announce('Sesión cerrada.');
}).catch(report);
el('account-profile').onclick=()=>{
  el<HTMLDetailsElement>('account-menu').open=false;
  el('empty-gate').hidden=true;
  el('operator-grid').hidden=false;
  el('gate-tabs').hidden=false;
  gate.querySelector<HTMLButtonElement>('[data-tab="profile"]')?.click();
};
el('empty-profile').onclick=()=>el('account-profile').click();
el('empty-logout').onclick=()=>el('logout').click();
const syncAssignments=()=>{
  if(gate.hidden || busy)return;
  void assignments().catch(()=>undefined);
};
el('sync-assignments').onclick=syncAssignments;
el('empty-refresh').onclick=syncAssignments;
window.addEventListener('focus',()=>{if(!gate.hidden && navigator.onLine)syncAssignments();});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible' && !gate.hidden && navigator.onLine)syncAssignments();});
el('account-exit').onclick=()=>el('logout').click();
el<HTMLFormElement>('profile-edit').onsubmit=async event=>{
  event.preventDefault();
  const data=new FormData(event.currentTarget as HTMLFormElement);
  const file=data.get('photo');
  let avatar:string|null|undefined=data.get('removePhoto')?null:undefined;
  try {
    if(file instanceof File && file.size){
      if(file.size>48000 || file.type!=='image/jpeg'){announce('Selecciona una imagen JPEG de hasta 48 KB.',true);return;}
      avatar=await new Promise<string>((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(String(reader.result));
        reader.onerror=reject;
        reader.readAsDataURL(file);
      });
    }
    const profile=await api<Profile>('/identity/profile',{name:data.get('name'),phone:data.get('phone')||null,avatar});
    el('profile-detail').textContent=profile.name+' · '+profile.email;
    el('account-name').textContent=profile.name;
    showAvatar(profile.avatar);
    const form=el<HTMLFormElement>('profile-edit');
    (form.elements.namedItem('photo') as HTMLInputElement).value='';
    (form.elements.namedItem('removePhoto') as HTMLInputElement).checked=false;
    announce('Perfil actualizado.');
  } catch(error){report(error);}
};
el<HTMLFormElement>('password-edit').onsubmit=event=>{
  event.preventDefault();
  void api('/identity/change-password',Object.fromEntries(new FormData(event.currentTarget as HTMLFormElement)))
    .then(()=>{endSession();announce('Contraseña actualizada. Inicia sesión de nuevo.');}).catch(report);
};
window.addEventListener('pagehide',stop);
void assignments().catch(()=>undefined);
