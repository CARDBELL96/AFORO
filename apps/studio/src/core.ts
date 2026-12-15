import type { EventData } from './models';
import type { VenueRecord } from './venueLibrary';
import { createContext } from 'react';

export const connected = import.meta.env?.VITE_AFORO_STUDIO_CORE === '1';
export interface Organization { id:string; name:string; role:'ORGANIZER'|'GATE_OPERATOR' }
export class CoreRequestError extends Error {
  constructor(message:string,readonly status:number){super(message);}
}
export const StudioOrganization=createContext<Organization | undefined>(undefined);
type StudioOrder=NonNullable<EventData['connectedOrders']>[number];
interface RecordDto<T> {
  id:string; details:T; publishedEventId?:string; lifecycleStatus?:'active'|'archived'|'cancelled';
  revenueCents?:number; admitted?:number; rejected?:number;
  inventory?:{id:string;capacity:number;sold:number;held:number}[];
  payments?:Omit<StudioOrder,'state'>[]; holds?:Omit<StudioOrder,'state'>[];
}
export async function api<T>(path:string, input?:unknown, options?:{signal?:AbortSignal}):Promise<T> {
  const response=await fetch('/api/v1'+path,{credentials:'include',
    signal:options?.signal,
    method:input===undefined?'GET':'POST', headers:input===undefined?{}:{'Content-Type':'application/json'},
    body:input===undefined?undefined:JSON.stringify(input)});
  const result=await response.json();
  if(!response.ok) throw new CoreRequestError(result.error?.message??'No se pudo conectar con API Core.',response.status);
  return result;
}
export async function loadWorkspace(organizationId:string,signal?:AbortSignal) {
  const dto=await api<{venues:RecordDto<VenueRecord>[];events:RecordDto<EventData>[]}>('/studio/workspace',{organizationId},{signal});
  return {
    venues:dto.venues.map(row=>({...row.details,id:row.id})),
    events:dto.events.map(row=>({...row.details,id:row.id,publishedEventId:row.publishedEventId,
      lifecycleStatus:row.lifecycleStatus??'active',
      status:row.lifecycleStatus==='cancelled'?'Cancelado' as const
        :row.lifecycleStatus==='archived'?'Finalizado' as const
        :row.publishedEventId?'En venta' as const:'Borrador' as const,
      sold:row.inventory?.reduce((total,sector)=>total+sector.sold,0)??0,
      pending:row.inventory?.reduce((total,sector)=>total+sector.held,0)??0,
      revenue:(row.revenueCents??0)/100,admitted:row.admitted??0,
      sectorCommitments:Object.fromEntries((row.inventory??[]).map(s=>[s.id,{issued:s.sold,held:s.held}])),
      connectedOrders:[...(row.payments??[]).filter(payment=>payment.at).map(payment=>({...payment,state:'Pagado' as const})),
        ...(row.holds??[]).map(hold=>({...hold,state:'Reservado' as const}))],
      connectedAttendance:typeof row.admitted==='number' && typeof row.rejected==='number'
        ? {accepted:row.admitted,rejected:row.rejected}
        : undefined,
    })),
  };
}
