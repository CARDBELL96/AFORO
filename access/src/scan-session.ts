export type ScanAttempt={assignmentId:string;token:string;attemptId:string};
export type ScanOutcome={ticketId:string;admitted:boolean};
const terminal=new Set(['INVALID_INPUT','INVALID_TICKET','TICKET_REVOKED','OTHER_EVENT','SECTOR_FORBIDDEN','GATE_FORBIDDEN','ORGANIZATION_FORBIDDEN','IDEMPOTENCY_CONFLICT']);

export function parseScanOutcome(value:unknown):ScanOutcome {
  if (!value || typeof value!=='object' || !('ticketId' in value) || !('admitted' in value) ||
    typeof value.ticketId!=='string' || !value.ticketId || typeof value.admitted!=='boolean')
    throw new Error('La respuesta no confirma la decisión.');
  return {ticketId:value.ticketId,admitted:value.admitted};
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
