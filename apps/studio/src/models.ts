import type { Location } from "./venueLibrary";
import type { EventIdentity } from "./eventProposal";
import type { Commitment, Plan } from "./venue";

export type Sector = {
  id?: string;
  name: string;
  capacity: number;
  color: string;
  price: number;
};

export type EventData = {
  id: string;
  publishedEventId?: string;
  lifecycleStatus?: "active" | "archived" | "cancelled";
  name: string;
  date: string;
  place: string;
  venueId?: string;
  location?: Location;
  status: "En venta" | "Borrador" | "Agotado" | "Finalizado" | "Cancelado";
  description?: string;
  slogan?: string;
  artDirection?: string;
  identity?: EventIdentity;
  proposedPalette?: Partial<Pick<EventIdentity, "primaryColor" | "secondaryColor" | "accentColor">>;
  category?: string;
  venueNotes?: string;
  time?: string;
  venue?: string;
  terms?: string;
  images?: Partial<Record<"cover" | "banner" | "thumbnail" | "venue", string>>;
  sectors?: Sector[];
  venuePlan?: Plan;
  sectorCommitments?: Commitment;
  capacity: number;
  sold: number;
  revenue: number;
  theme: string;
  day: string;
  month: string;
  connectedOrders?: {id:string;sectorId:string;quantity:number;cents:number;at:string;method?:string;state:"Pagado"|"Reservado"}[];
  connectedAttendance?: {accepted:number;rejected:number};
};
