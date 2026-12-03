export type ScanAttempt={assignmentId:string;token:string;attemptId:string};
export type ScanOutcome={
  ticketId:string;
  admitted:boolean;
  admittedAt?:string;
  firstAdmittedAt?:string;
  firstGate?:string;
  eventId?:string;
  sectorId?:string;
};
export type ScanAlert={
  kind:'success'|'error'|'info';
  title:string;
  detail:string;
  meta?:string;
};
const terminal=new Set(['INVALID_INPUT','INVALID_TICKET','TICKET_REVOKED','OTHER_EVENT','SECTOR_FORBIDDEN','GATE_FORBIDDEN','ORGANIZATION_FORBIDDEN','IDEMPOTENCY_CONFLICT']);
const aforoTokenPattern=/^[A-Za-z0-9_-]{24,1500}\.[A-Za-z0-9_-]{40,200}$/;

export function looksLikeAforoToken(raw:string):boolean {
  const value=raw.trim();
  if(!value || value.length>2000)return false;
  return aforoTokenPattern.test(value);
}

export function classifyScanError(code:string|undefined,online:boolean):ScanAlert {
  if(!online || !code)return {
    kind:'error',
    title:'SIN CONEXIÓN',
    detail:'No se pudo verificar la entrada. No autorizar el ingreso.',
  };
  switch(code){
    case 'INVALID_TICKET':
    case 'INVALID_INPUT':
      return {kind:'error',title:'QR NO VÁLIDO',detail:'Este código no corresponde a una entrada válida de AFORO.'};
    case 'OTHER_EVENT':
      return {kind:'error',title:'EVENTO INCORRECTO',detail:'La entrada pertenece a otro evento.'};
    case 'SECTOR_FORBIDDEN':
    case 'GATE_FORBIDDEN':
      return {kind:'error',title:'SECTOR O PUERTA INCORRECTOS',detail:'La entrada no está autorizada para este punto de acceso.'};
    case 'TICKET_REVOKED':
      return {kind:'error',title:'ENTRADA CANCELADA',detail:'Esta entrada fue anulada y no permite el ingreso.'};
    default:
      return {kind:'error',title:'ACCESO DENEGADO',detail:'No se pudo autorizar el ingreso.'};
  }
}

export function parseScanOutcome(value:unknown):ScanOutcome {
  if (!value || typeof value!=='object' || !('ticketId' in value) || !('admitted' in value) ||
    typeof value.ticketId!=='string' || !value.ticketId || typeof value.admitted!=='boolean')
    throw new Error('La respuesta no confirma la decisión.');
  const raw=value as Record<string,unknown>;
  return {
    ticketId:raw.ticketId as string,
    admitted:raw.admitted as boolean,
    ...(typeof raw.admittedAt==='string'?{admittedAt:raw.admittedAt}:{}),
    ...(typeof raw.firstAdmittedAt==='string'?{firstAdmittedAt:raw.firstAdmittedAt}:{}),
    ...(typeof raw.firstGate==='string'?{firstGate:raw.firstGate}:{}),
    ...(typeof raw.eventId==='string'?{eventId:raw.eventId}:{}),
    ...(typeof raw.sectorId==='string'?{sectorId:raw.sectorId}:{}),
  };
}

export function createScanSession(makeId:()=>string) {
  let pending:ScanAttempt|undefined;
  return {
    begin(assignmentId:string,token:string) {
      if(pending && (pending.assignmentId!==assignmentId || pending.token!==token))return undefined;
      pending ??= {assignmentId,token,attemptId:makeId()};
      return pending;
    },
    finish() {pending=undefined;},
    failure(code?:string) {if(code && terminal.has(code))pending=undefined;},
  };
}

export function cameraConstraints(deviceId?:string):MediaStreamConstraints {
  return {audio:false,video:deviceId?{deviceId:{exact:deviceId}}:{facingMode:{ideal:'environment'}}};
}
