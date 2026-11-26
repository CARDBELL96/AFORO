import type { ITicketsModuleFacade } from '../../tickets/application/facade';
export interface AdmissionPort { admit(ticketId:string,attemptId:string):Promise<{ticketId:string;admitted:boolean}>; }
export interface IAccessModuleFacade { scan(token:string,attemptId:string):Promise<{ticketId:string;admitted:boolean}>; }
export class Access implements IAccessModuleFacade {
  constructor(private tickets:ITicketsModuleFacade,private admissions:AdmissionPort) {}
  async scan(token:string,attemptId:string) {
    const ticket=await this.tickets.verify(token);
    return this.admissions.admit(ticket.id,attemptId);
  }
}
