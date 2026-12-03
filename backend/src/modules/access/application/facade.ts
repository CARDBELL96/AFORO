import type { ITicketsModuleFacade } from '../../tickets/application/facade';
import { BusinessError } from '../../../shared';
export interface GateScope { id:string; eventId:string; sectorId:string }
export interface AdmissionPort { admit(ticketId:string,attemptId:string,scope?:GateScope):Promise<{ticketId:string;admitted:boolean}>; }
export interface IAccessModuleFacade { scan(token:string,attemptId:string,scope?:GateScope):Promise<{ticketId:string;admitted:boolean}>; }
export class Access implements IAccessModuleFacade {
  constructor(private tickets:ITicketsModuleFacade,private admissions:AdmissionPort) {}
  async scan(token:string,attemptId:string,scope?:GateScope) {
    const ticket=await this.tickets.verify(token,Boolean(scope));
    if (!scope && ticket.eventId.startsWith('studio-'))
      throw new BusinessError(403,'GATE_FORBIDDEN','Usa una asignación de puerta para este evento.');
    if (scope && scope.eventId!==ticket.eventId) throw new BusinessError(409,'OTHER_EVENT','La entrada corresponde a otro evento.');
    if (scope && scope.sectorId!==ticket.sectorId) throw new BusinessError(403,'SECTOR_FORBIDDEN','Esta puerta no autoriza el sector.');
    return this.admissions.admit(ticket.id,attemptId,scope);
  }
}
